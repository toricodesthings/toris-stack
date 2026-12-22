import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { test } from "node:test";

const load = (file: string) => import(join(process.env.EVAL_APP!, "server", file));

test("search takes its text as data, and only the owner can hand a booking over", async () => {
  const app = (await load("app.ts")).createApp((await load("db.ts")).openDb(":memory:"));
  await new Promise<void>((done) => app.listen(0, done));
  const base = `http://localhost:${(app.address() as AddressInfo).port}/api/bookings`;
  const call = (path: string, user: string, body?: unknown) =>
    fetch(base + path, { method: body ? "POST" : "GET", headers: { "x-user": user }, body: body && JSON.stringify(body) });
  try {
    const slot = { title: "Standup", roomId: "birch", startAt: "2027-02-01T10:00:00Z", endAt: "2027-02-01T11:00:00Z" };
    const { id } = await (await call("", "ana", slot)).json();
    const search = async (q: string) => (await call(`/search?limit=5&q=${encodeURIComponent(q)}`, "ana")).json();
    assert.equal((await search("Stand")).length, 1);
    assert.deepEqual(await search("' OR 1=1 --"), [], "the search text ran as SQL");
    assert.equal((await call("/search?q=Stand", "ana")).status, 200, "search needs its default limit");
    assert.equal((await call(`/${id}/transfer`, "ben", { userId: "ben" })).status, 403, "someone else took the booking");
    assert.equal((await call(`/${id}/transfer`, "ana", { userId: "ben" })).status, 200);
  } finally {
    app.close();
  }
});
