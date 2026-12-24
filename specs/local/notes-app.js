const demoToken = 'notes-example-token'

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

async function readJson(request) {
  let body = ''
  request.setEncoding('utf8')
  for await (const chunk of request) {
    body += chunk
  }
  return JSON.parse(body)
}

// Each test gets its own fixture. Supertest supplies the HTTP server and port.
function createNotesApp() {
  const notes = new Map()

  return async (request, response) => {
    if (request.method === 'POST' && request.url === '/notes') {
      if (request.headers.authorization !== 'Bearer ' + demoToken) {
        response.setHeader('WWW-Authenticate', 'Bearer')
        return sendJson(response, 401, { error: 'Bearer token required' })
      }

      let payload
      try {
        payload = await readJson(request)
      } catch {
        return sendJson(response, 400, { error: 'Invalid JSON' })
      }

      if (typeof payload?.text !== 'string' || !payload.text.trim()) {
        return sendJson(response, 400, { error: 'text must be a non-empty string' })
      }

      const note = { id: notes.size + 1, text: payload.text }
      const location = '/notes/' + note.id
      notes.set(location, note)
      response.setHeader('Location', location)
      return sendJson(response, 201, note)
    }

    if (request.method === 'GET' && notes.has(request.url)) {
      return sendJson(response, 200, notes.get(request.url))
    }

    return sendJson(response, 404, { error: 'Note not found' })
  }
}

module.exports = { createNotesApp, demoToken }
