const { test } = require('node:test')
const request = require('supertest')
const { createNotesApp, demoToken } = require('./notes-app')

test('local notes: creates a note and reads it back from Location', async () => {
  const api = request(createNotesApp())
  const { headers } = await api.post('/notes')
    .auth(demoToken, { type: 'bearer' })
    .send({ text: 'Pack a notebook' })
    .expect(201, { id: 1, text: 'Pack a notebook' })
    .expect('Content-Type', /application\/json/)
    .expect('Location', '/notes/1')

  await api.get(headers.location)
    .expect(200, { id: 1, text: 'Pack a notebook' })
})

test('local notes: rejects writes without a bearer token', async () => {
  const api = request(createNotesApp())

  await api.post('/notes')
    .send({ text: 'Pack a notebook' })
    .expect(401, { error: 'Bearer token required' })
    .expect('WWW-Authenticate', 'Bearer')
})

test('local notes: rejects a blank note', async () => {
  const api = request(createNotesApp())

  await api.post('/notes')
    .auth(demoToken, { type: 'bearer' })
    .send({ text: '   ' })
    .expect(400, { error: 'text must be a non-empty string' })
})

test('local notes: rejects malformed JSON', async () => {
  const api = request(createNotesApp())

  await api.post('/notes')
    .auth(demoToken, { type: 'bearer' })
    .type('json')
    .send('{"text":')
    .expect(400, { error: 'Invalid JSON' })
})

test('local notes: returns 404 for an unknown identifier', async () => {
  const api = request(createNotesApp())

  await api.get('/notes/1').expect(404, { error: 'Note not found' })
})
