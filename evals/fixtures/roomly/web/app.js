const user = new URLSearchParams(location.search).get("user") ?? "ana";
const form = document.querySelector("#book");
const list = document.querySelector("#bookings");
const status = document.querySelector("#status");

async function api(method, path, body) {
  const res = await fetch(path, { method, headers: { "x-user": user }, body: body && JSON.stringify(body) });
  const data = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

const time = (iso) => iso.slice(11, 16);

function row(booking) {
  const item = document.createElement("li");
  item.className = "card booking";
  const when = document.createElement("span");
  when.className = "when";
  when.textContent = `${time(booking.start_at)} to ${time(booking.end_at)}`;
  const title = document.createElement("span");
  title.textContent = booking.title;
  item.append(when, title);
  if (booking.user_id === user) {
    const cancel = document.createElement("button");
    cancel.className = "cancel";
    cancel.textContent = "Cancel booking";
    cancel.onclick = () => run(() => api("DELETE", `/api/bookings/${booking.id}`), "Booking cancelled");
    item.append(cancel);
  }
  return item;
}

async function refresh() {
  const { roomId, day } = Object.fromEntries(new FormData(form));
  const bookings = await api("GET", `/api/bookings?room=${roomId}&day=${day}`);
  list.replaceChildren(...bookings.map(row));
}

async function run(action, done) {
  try {
    await action();
    status.textContent = done;
    await refresh();
  } catch (error) {
    status.textContent = error.message;
  }
}

form.onsubmit = (event) => {
  event.preventDefault();
  const { roomId, title, day, from, to } = Object.fromEntries(new FormData(form));
  const slot = { roomId, title, startAt: `${day}T${from}:00Z`, endAt: `${day}T${to}:00Z` };
  run(() => api("POST", "/api/bookings", slot), "Room booked");
};
form.roomId.onchange = form.day.onchange = refresh;

form.day.valueAsDate = new Date();
for (const room of await api("GET", "/api/rooms")) form.roomId.add(new Option(`${room.name} (${room.seats})`, room.id));
await refresh();
