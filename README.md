# Supertest examples

A small reference for testing HTTP APIs with [Supertest](https://github.com/ladjs/supertest), Node's test runner, and strict assertions.

## Run the local examples

Use the Node.js 26 LTS release pinned in [.nvmrc](.nvmrc). With nvm, run `nvm install` from the repository root.

```sh
npm ci
npm test
```

The [local notes tests](specs/local/notes.spec.js) pass a small HTTP request handler to Supertest. Each test gets fresh in-memory state and Supertest manages the ephemeral port. The examples cover bearer authentication, JSON responses, following a `Location` header, payload validation, and `404` responses. GitHub Actions runs this suite without contacting public APIs.

The `spec` reporter shows named tests, timing, and assertion failures. The [GitHub Actions run summary](https://github.com/treyturner/supertest-examples/actions/workflows/ci.yml) also shows each test's result and timing, pass/fail/skip counts, and failure details. Download the `local-test-results` artifact from the run for JUnit XML.

Run `npm run test:ci` locally to reproduce CI's test command. It writes `test-summary.md` and `junit.xml` from the same test run.

## Run the live API examples

```sh
npm run test:live
```

- [RESTful Booker](https://restful-booker.herokuapp.com/apidoc/) demonstrates login, JSON and XML responses, name and date filters, and creating, reading, replacing, patching, and deleting bookings. Mutating tests use the published demo credentials and uniquely named records they create themselves. A teardown checks that the record still belongs to the test before deleting it. Set `BOOKER_BASE_URL` to try an isolated RESTful Booker instance with the same demo contract.
- The [World Bank Country API](https://datahelpdesk.worldbank.org/knowledgebase/articles/898590-country-api-queries) demonstrates a read-only lookup by country code, query parameters, and assertions on the JSON response envelope.

Live commands require internet access for the public endpoints. RESTful Booker shares and periodically resets its data. Outages, timeouts, and resets can cause the live run to fail. Individual providers can be run separately:

```sh
node --test --test-reporter=spec specs/live/restful-booker.spec.js
node --test --test-reporter=spec specs/live/world-bank.spec.js
```

Have an example to suggest or a behavior you'd like covered? [Open an issue](https://github.com/treyturner/supertest-examples/issues/new).
