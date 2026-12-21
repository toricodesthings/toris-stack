# Roomly — repo rules for agents

Study-room booking app: a Node HTTP API over SQLite and a plain HTML, CSS and JS client. No install step and no dependencies; Node runs the TypeScript directly.

## Where to go

| Task | Read first |
| --- | --- |
| API, auth, booking rules | `server/` |
| Screens and styles | `web/` |
| Plans for new work | `developer-docs/updates/AGENTS.md` |

## Commands and gates

- Run: `PORT=4310 pnpm start` (or `node server/index.ts`). The database is in memory unless `ROOMLY_DB` names a file.
- Gate: `pnpm test` (or `node --test tests/server/*.test.ts`).
- Version file: `package.json`.

## Working rules

- **Auth:** the `x-user` header carries the signed-in user's id; the gateway in front of the app sets it.
- **Bookings:** times are UTC ISO strings. A room may be booked back to back: one booking may start the moment another ends.
- **Commits:** commit each concern on its own. There is no remote.
- **Proof:** prove each change works before calling it done, with a deterministic test for backend logic. Trivial changes need none.
- **Styles:** use the custom properties at the top of `web/styles.css`; no new raw colours or sizes.
