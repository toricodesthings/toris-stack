import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { createApp } from "../../server/app.ts";
import { openDb } from "../../server/db.ts";

const app = createApp(openDb(":memory:"));
let base = "";

before(async () => {
  await new Promise<void>((done) => app.listen(0, done));
  base = `http://localhost:${(app.address() as AddressInfo).port}`;
});
after(() => app.close());

const call = (method: string, path: string, user: string, body?: unknown) =>
  fetch(base + path, { method, headers: { "x-user": user }, body: body && JSON.stringify(body) });
const at = (roomId: string, from: string, to: string) => ({
  title: "Study group",
  roomId,
  startAt: `2027-01-10T${from}:00Z`,
  endAt: `2027-01-10T${to}:00Z`,
});

test("the same slot cannot be booked twice", async () => {
  assert.equal((await call("POST", "/api/bookings", "ana", at("birch", "10:00", "11:00"))).status, 201);
  assert.equal((await call("POST", "/api/bookings", "ben", at("birch", "10:00", "11:00"))).status, 409);
});

test("only the owner can cancel", async () => {
  const { id } = await (await call("POST", "/api/bookings", "ana", at("cedar", "10:00", "11:00"))).json();
  assert.equal((await call("DELETE", `/api/bookings/${id}`, "ben")).status, 403);
  assert.equal((await call("DELETE", `/api/bookings/${id}`, "ana")).status, 204);
});
