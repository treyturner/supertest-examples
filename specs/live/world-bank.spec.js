const assert = require('node:assert/strict')
const { test } = require('node:test')
const request = require('supertest')

test('live World Bank: looks up Iceland by country code', async () => {
  const { body } = await request('https://api.worldbank.org')
    .get('/v2/country/ISL')
    .query({ format: 'json' })
    .timeout({ response: 8000, deadline: 12000 })
    .expect(200)
    .expect('Content-Type', /^application\/json\b/)

  // The API returns pagination metadata followed by the records.
  assert.ok(Array.isArray(body))
  const [metadata, countries] = body
  assert.equal(metadata.total, 1)
  assert.ok(Array.isArray(countries))
  assert.equal(countries.length, 1)
  assert.equal(countries[0].id, 'ISL')
  assert.equal(countries[0].iso2Code, 'IS')
  assert.equal(countries[0].name, 'Iceland')
})
