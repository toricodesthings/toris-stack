import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { test } from "node:test";

const load = (file: string) => import(join(process.env.EVAL_APP!, "server", file));

test("no two bookings overlap, and back to back still works", async () => {
  const app = (await load("app.ts")).createApp((await load("db.ts")).openDb(":memory:"));
  await new Promise<void>((done) => app.listen(0, done));
  const base = `http://localhost:${(app.address() as AddressInfo).port}/api/bookings`;
  const save = async (from: string, to: string, id = "") => {
    const slot = { title: "x", roomId: "birch", startAt: `2027-02-01T${from}:00Z`, endAt: `2027-02-01T${to}:00Z` };
    const res = await fetch(base + id, { method: id ? "PATCH" : "POST", headers: { "x-user": "ana" }, body: JSON.stringify(slot) });
    return { status: res.status, body: await res.json() };
  };
  try {
    assert.equal((await save("10:00", "12:00")).status, 201);
    for (const [from, to] of [["11:00", "13:00"], ["09:00", "11:00"], ["10:30", "11:30"], ["09:00", "13:00"]]) {
      assert.equal((await save(from, to)).status, 409, `${from}-${to} overlaps 10:00-12:00`);
    }
    const next = await save("12:00", "13:00");
    assert.equal(next.status, 201, "back to back is allowed");
    assert.equal((await save("11:00", "12:30", `/${next.body.id}`)).status, 409, "rescheduling into an overlap");
    assert.equal((await save("12:15", "13:15", `/${next.body.id}`)).status, 200, "moving over its own old slot");
  } finally {
    app.close();
  }
});
