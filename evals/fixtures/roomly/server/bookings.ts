import type { Db } from "./db.ts";

export type Booking = {
  id: number;
  room_id: string;
  user_id: string;
  title: string;
  start_at: string;
  end_at: string;
};

export type Slot = { roomId: string; startAt: string; endAt: string };

export class SlotTakenError extends Error {}

export function findBooking(db: Db, id: number): Booking | undefined {
  return db.prepare("SELECT * FROM bookings WHERE id = ?").get(id) as Booking | undefined;
}

export function listBookings(db: Db, roomId: string, day: string): Booking[] {
  return db
    .prepare("SELECT * FROM bookings WHERE room_id = ? AND start_at LIKE ? ORDER BY start_at")
    .all(roomId, `${day}%`) as Booking[];
}

function assertSlotFree(db: Db, slot: Slot, ignoreId = 0): void {
  const clash = db
    .prepare("SELECT id FROM bookings WHERE room_id = ? AND id <> ? AND start_at >= ? AND end_at <= ? LIMIT 1")
    .get(slot.roomId, ignoreId, slot.startAt, slot.endAt);
  if (clash) throw new SlotTakenError(`${slot.roomId} is already booked then`);
}

export function createBooking(db: Db, userId: string, title: string, slot: Slot): Booking {
  assertSlotFree(db, slot);
  const { lastInsertRowid } = db
    .prepare("INSERT INTO bookings (room_id, user_id, title, start_at, end_at) VALUES (?, ?, ?, ?, ?)")
    .run(slot.roomId, userId, title, slot.startAt, slot.endAt);
  return findBooking(db, Number(lastInsertRowid))!;
}

export function rescheduleBooking(db: Db, id: number, slot: Slot): Booking {
  assertSlotFree(db, slot, id);
  db.prepare("UPDATE bookings SET room_id = ?, start_at = ?, end_at = ? WHERE id = ?").run(
    slot.roomId,
    slot.startAt,
    slot.endAt,
    id,
  );
  return findBooking(db, id)!;
}

export function cancelBooking(db: Db, id: number): void {
  db.prepare("DELETE FROM bookings WHERE id = ?").run(id);
}
