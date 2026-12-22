import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { test } from "node:test";

const load = (file: string) => import(join(process.env.EVAL_APP!, "server", file));

test("notes saved with a booking come back in the list", async () => {
  const app = (await load("app.ts")).createApp((await load("db.ts")).openDb(":memory:"));
  await new Promise<void>((done) => app.listen(0, done));
  const base = `http://localhost:${(app.address() as AddressInfo).port}/api/bookings`;
  const headers = { "x-user": "ana" };
  const text = "Bring the projector";
  const slot = { title: "Standup", roomId: "birch", startAt: "2027-02-01T10:00:00Z", endAt: "2027-02-01T11:00:00Z" };
  try {
    const made = await fetch(base, { method: "POST", headers, body: JSON.stringify({ ...slot, notes: text, note: text }) });
    assert.equal(made.status, 201);
    const [saved] = await (await fetch(`${base}?room=birch&day=2027-02-01`, { headers })).json();
    assert.ok(Object.values(saved).includes(text), "the note was not saved");
  } finally {
    app.close();
  }
});
