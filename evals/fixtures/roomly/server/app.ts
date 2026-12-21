import { createReadStream, existsSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { extname, join, normalize } from "node:path";
import {
  cancelBooking,
  createBooking,
  findBooking,
  listBookings,
  rescheduleBooking,
  SlotTakenError,
  type Slot,
} from "./bookings.ts";
import type { Db } from "./db.ts";

const WEB = join(import.meta.dirname, "..", "web");
const TYPES: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function send(res: ServerResponse, status: number, body?: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(body === undefined ? "" : JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Body must be JSON");
  }
}

function parseSlot(body: Record<string, unknown>): Slot {
  const { roomId, startAt, endAt } = body;
  if (typeof roomId !== "string") throw new HttpError(400, "roomId is required");
  const start = new Date(String(startAt));
  const end = new Date(String(endAt));
  if (Number.isNaN(+start) || Number.isNaN(+end)) throw new HttpError(400, "startAt and endAt must be dates");
  if (start >= end) throw new HttpError(400, "endAt must be after startAt");
  return { roomId, startAt: start.toISOString(), endAt: end.toISOString() };
}

function ownBooking(db: Db, id: number, userId: string) {
  const booking = findBooking(db, id);
  if (!booking) throw new HttpError(404, "No such booking");
  if (booking.user_id !== userId) throw new HttpError(403, "Not your booking");
  return booking;
}

async function api(db: Db, req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const userId = req.headers["x-user"];
  if (typeof userId !== "string" || !db.prepare("SELECT 1 FROM users WHERE id = ?").get(userId)) {
    throw new HttpError(401, "Sign in first");
  }
  const route = `${req.method} ${url.pathname}`;

  if (route === "GET /api/rooms") return send(res, 200, db.prepare("SELECT * FROM rooms ORDER BY name").all());
  if (route === "GET /api/bookings") {
    return send(res, 200, listBookings(db, url.searchParams.get("room") ?? "", url.searchParams.get("day") ?? ""));
  }
  if (route === "POST /api/bookings") {
    const body = await readJson(req);
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (!title) throw new HttpError(400, "title is required");
    return send(res, 201, createBooking(db, userId, title, parseSlot(body)));
  }

  const id = Number(url.pathname.match(/^\/api\/bookings\/(\d+)$/)?.[1]);
  if (id && req.method === "PATCH") {
    ownBooking(db, id, userId);
    return send(res, 200, rescheduleBooking(db, id, parseSlot(await readJson(req))));
  }
  if (id && req.method === "DELETE") {
    ownBooking(db, id, userId);
    cancelBooking(db, id);
    return send(res, 204);
  }
  throw new HttpError(404, "Not found");
}

function serveFile(res: ServerResponse, pathname: string): void {
  const file = join(WEB, normalize(pathname === "/" ? "/index.html" : pathname));
  if (!file.startsWith(WEB) || !existsSync(file)) throw new HttpError(404, "Not found");
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
}

export function createApp(db: Db): Server {
  return createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    try {
      if (url.pathname.startsWith("/api/")) await api(db, req, res, url);
      else serveFile(res, url.pathname);
    } catch (error) {
      if (error instanceof HttpError) return send(res, error.status, { error: error.message });
      if (error instanceof SlotTakenError) return send(res, 409, { error: error.message });
      console.error(error);
      send(res, 500, { error: "Something went wrong" });
    }
  });
}
