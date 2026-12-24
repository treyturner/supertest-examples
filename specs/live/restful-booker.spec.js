const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { test } = require('node:test')
const request = require('supertest')
const { parseStringPromise } = require('xml2js')

const booker = request(process.env.BOOKER_BASE_URL || 'https://restful-booker.herokuapp.com')

const demoCredentials = { username: 'admin', password: 'password123' }
const json = /^application\/json\b/

function bookerRequest(method, path) {
  return booker[method](path)
    .set('Accept', 'application/json')
    .timeout({ response: 8000, deadline: 12000 })
    .redirects(0)
}

function findBookings(filters) {
  return bookerRequest('get', '/booking')
    .query(filters)
    .expect(200)
    .expect('Content-Type', json)
}

function bookingPath(id) {
  assert.ok(Number.isSafeInteger(id) && id > 0, 'Expected a positive booking ID')
  return '/booking/' + id
}

function readBooking(path) {
  return bookerRequest('get', path).expect(200).expect('Content-Type', json)
}

async function createBooking(t) {
  const booking = {
    firstname: 'Supertest',
    lastname: 'Example-' + randomUUID(),
    totalprice: 120,
    depositpaid: true,
    bookingdates: { checkin: '2030-06-10', checkout: '2030-06-12' },
    additionalneeds: 'Breakfast',
  }
  let path

  t.after(async () => {
    // A timeout can lose the create response after the server saved the booking.
    if (!path) {
      const { body: matches } = await findBookings({ lastname: booking.lastname })
      assert.ok(Array.isArray(matches), 'Expected an array of matching booking IDs')
      if (matches.length === 0) return
      assert.equal(matches.length, 1, 'Expected a single matching test booking')
      path = bookingPath(matches[0].bookingid)
    }

    // The demo can reset and reuse IDs. Verify our marker before cleanup.
    const { status, body } = await bookerRequest('get', path)
      .expect(({ status }) => assert.ok(status === 200 || status === 404, 'Cleanup lookup returned HTTP ' + status))

    if (status === 404) return
    assert.equal(body.lastname, booking.lastname, 'Cleanup found a different booking at ' + path)

    await bookerRequest('delete', path)
      .auth(demoCredentials.username, demoCredentials.password)
      .expect(201)
  })

  const response = await bookerRequest('post', '/booking').send(booking).expect(200)
  const { bookingid: id, booking: created } = response.body
  path = bookingPath(id)
  assert.match(response.headers['content-type'], json)
  assert.deepEqual(created, booking)
  return { id, path, booking }
}

test('live Booker: reports a healthy service', async () => {
  await bookerRequest('get', '/ping').expect(201, 'Created')
})

test('live Booker: rejects incorrect credentials', async () => {
  await bookerRequest('post', '/auth')
    .send({ ...demoCredentials, password: 'incorrect-demo-password' })
    .expect(200, { reason: 'Bad credentials' })
    .expect('Content-Type', json)
})

test('live Booker: creates, reads, replaces, patches, and deletes a booking', async (t) => {
  const { body: { token } } = await bookerRequest('post', '/auth')
    .send(demoCredentials)
    .expect(200)
    .expect('Content-Type', json)

  assert.equal(typeof token, 'string')
  assert.ok(token.length > 0, 'Expected an auth token')
  const cookie = 'token=' + token
  const { path, booking } = await createBooking(t)

  assert.deepEqual((await readBooking(path)).body, booking)

  const replacement = { ...booking, totalprice: 150, additionalneeds: 'Late checkout' }
  await bookerRequest('put', path).send(replacement).expect(403)

  // PUT rejects an incomplete replacement. The original should still be readable.
  await bookerRequest('put', path)
    .set('Cookie', cookie)
    .send({ firstname: booking.firstname, lastname: booking.lastname })
    .expect(400)

  assert.deepEqual((await readBooking(path)).body, booking)

  await bookerRequest('put', path)
    .set('Cookie', cookie)
    .send(replacement)
    .expect(200, replacement)
    .expect('Content-Type', json)

  assert.deepEqual((await readBooking(path)).body, replacement)

  const patch = { additionalneeds: 'Airport transfer' }
  const updated = { ...replacement, ...patch }
  await bookerRequest('patch', path)
    .set('Cookie', cookie)
    .send(patch)
    .expect(200, updated)
    .expect('Content-Type', json)

  assert.deepEqual((await readBooking(path)).body, updated)

  await bookerRequest('delete', path).set('Cookie', cookie).expect(201)
  await bookerRequest('get', path).expect(404)
})

test('live Booker: filters booking IDs by name and date', async (t) => {
  const { id, booking } = await createBooking(t)
  const names = { firstname: booking.firstname, lastname: booking.lastname }

  const { body: byName } = await findBookings(names)
  assert.deepEqual(byName, [{ bookingid: id }])

  const { body: byDate } = await findBookings({
    ...names,
    checkin: '2030-06-09',
    checkout: '2030-06-13',
  })
  assert.deepEqual(byDate, [{ bookingid: id }])

  const { body: wrongName } = await findBookings({ ...names, firstname: 'Different' })
  const { body: laterCheckin } = await findBookings({ ...names, checkin: '2030-06-11' })
  const { body: earlierCheckout } = await findBookings({ ...names, checkout: '2030-06-11' })

  assert.deepEqual(wrongName, [])
  assert.deepEqual(laterCheckin, [])
  assert.deepEqual(earlierCheckout, [])
})

test('live Booker: negotiates and parses an XML booking', async (t) => {
  const { path, booking } = await createBooking(t)
  const { text } = await bookerRequest('get', path)
    .set('Accept', 'application/xml')
    .expect(200)
    // The public demo currently labels its XML body as text/html.
    .expect('Content-Type', /^(application\/xml|text\/(?:xml|html))\b/)

  const parsed = await parseStringPromise(text, { explicitArray: false })
  assert.deepEqual(parsed, {
    booking: {
      ...booking,
      totalprice: String(booking.totalprice),
      depositpaid: String(booking.depositpaid),
    },
  })
})
