import { DatabaseSync } from "node:sqlite";

export type Db = DatabaseSync;

export function openDb(path = process.env.ROOMLY_DB ?? ":memory:"): Db {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, name TEXT NOT NULL, seats INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS bookings_room ON bookings (room_id, start_at);
    INSERT OR IGNORE INTO users VALUES ('ana', 'Ana'), ('ben', 'Ben'), ('cho', 'Cho');
    INSERT OR IGNORE INTO rooms VALUES ('birch', 'Birch', 4), ('cedar', 'Cedar', 8), ('maple', 'Maple', 2);
  `);
  return db;
}
