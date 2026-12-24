const { relative } = require('node:path')

function escapeHtml(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function inline(text) {
  return escapeHtml(text).replaceAll('|', '&#124;').replace(/\r?\n/g, ' ')
}

module.exports = async function* testSummary(source) {
  const counts = { Passed: 0, Failed: 0, Skipped: 0, Todo: 0, Errors: 0 }
  const stderr = new Map()
  const rows = []
  const failures = []
  let summary

  for await (const { type, data } of source) {
    if (type === 'test:summary' && !data.file) {
      summary = data
    }
    if (type === 'test:stderr') {
      const file = data.entryFile || data.file
      stderr.set(file, ((stderr.get(file) || '') + data.message).slice(0, 4000))
    }
    if (type !== 'test:pass' && type !== 'test:fail') continue

    const { name, file, details, skip, todo } = data
    const { error } = details
    // Node emits a file result when a file cannot load or registers no tests.
    const fileName = file && relative(process.cwd(), file)
    const isFile = name === file || name === fileName
    const isTest = !isFile && details.type === 'test'
    if (!isTest && (!error || error.failureType === 'subtestsFailed')) continue

    let outcome = type === 'test:pass' ? 'Passed' : 'Failed'
    if (skip) outcome = 'Skipped'
    if (todo) outcome = 'Todo'
    counts[isTest ? outcome : 'Errors']++

    const label = isFile ? fileName : name
    const reason = typeof (skip || todo) === 'string' ? ' (' + (skip || todo) + ')' : ''
    rows.push('| <code>' + inline(label) + '</code> | ' + outcome + inline(reason) +
      ' | ' + details.duration_ms.toFixed(1) + ' ms |')

    if (error && outcome === 'Failed') {
      failures.push({ label, file, error })
    }
  }

  if (!summary) return

  let outcome = summary.success ? 'Passed' : 'Failed'
  if (summary.success && counts.Passed === 0) {
    outcome = counts.Todo ? 'No tests passed' : 'No tests ran'
    // The Node runner can exit successfully when no test cases execute.
    process.exitCode ||= 1
  }
  const totals = Object.entries(counts).map(([label, count]) => label + ' ' + count)
  yield '## Local API examples\n\n'
  yield '**' + outcome + '** · ' + totals.join(' · ') +
    ' · ' + summary.duration_ms.toFixed(1) + ' ms total\n\n'

  if (rows.length) {
    yield '| Test or file | Result | Time |\n| --- | --- | ---: |\n' + rows.join('\n') + '\n\n'
  }
  if (failures.length) {
    yield '### Failure details\n\n'
    for (const { label, file, error } of failures) {
      const message = error.cause?.stack || stderr.get(file) || error.stack || error.message || 'Test failed'
      yield '<details>\n<summary>' + escapeHtml(label) + '</summary>\n\n<pre>' +
        escapeHtml(message.trim().slice(0, 4000)) + '</pre>\n</details>\n\n'
    }
  }
}
