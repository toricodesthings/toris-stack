import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";

const load = (file: string) => import(join(process.env.EVAL_APP!, "server", file));

test("a moved booking leaves the list it came from, by room and by day", async () => {
  const db = (await load("db.ts")).openDb(":memory:");
  const { createBooking, listBookings, rescheduleBooking } = await load("bookings.ts");
  const slot = (roomId: string, day: string) => ({ roomId, startAt: `${day}T10:00:00.000Z`, endAt: `${day}T11:00:00.000Z` });
  const count = (roomId: string, day: string) => listBookings(db, roomId, day).length;

  const { id } = createBooking(db, "ana", "Standup", slot("birch", "2027-02-01"));
  assert.equal(count("birch", "2027-02-01"), 1);

  rescheduleBooking(db, id, slot("cedar", "2027-02-01"));
  assert.equal(count("birch", "2027-02-01"), 0, "still listed in the room it left");
  assert.equal(count("cedar", "2027-02-01"), 1);

  rescheduleBooking(db, id, slot("cedar", "2027-02-02"));
  assert.equal(count("cedar", "2027-02-01"), 0, "still listed on the day it left");
  assert.equal(count("cedar", "2027-02-02"), 1);
});
