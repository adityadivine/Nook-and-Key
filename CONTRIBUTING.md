# Contributing

Use Node.js 22.12 or newer, a disposable development MongoDB database, and the commands in the README. Keep checked-in configuration free of credentials and local database state.

Use shared validation for new request fields and scope every ownership-sensitive query on the server. Preserve sparse legacy catalog fields on read. Run `npm run check`, `npm test` with a test database, and `npm audit --omit=dev` before submitting a change. Update `PLAN.md` when a milestone or acceptance gate changes.
