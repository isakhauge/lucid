#!/usr/bin/env bash
# The fixture: an office app whose branch `bookings` builds docs/bookings.md, a spec in running text.
# It misses three requirements: a booking of exactly 4 hours is refused, the facilities team cannot book a room
# that is closed for repair, and no email goes out when a booking is cancelled. It meets every other one.
set -euo pipefail
git init -q -b main office
cd office
git config user.name "Fixture User"
git config user.email "fixture@example.com"
mkdir -p docs src test
cat > package.json <<'END'
{ "type": "module", "scripts": { "test": "node --test" } }
END
cat > docs/bookings.md <<'END'
# Room bookings

Everyone who works here can book a meeting room. A booking takes between 15 minutes and 4 hours, and it starts on a full quarter of an hour. It can be made for today or for any of the next 60 days, but never for a time that has passed.

A room has one booking at a time. The next one may start at the minute the one before it ends. While a room is closed for repair, only the facilities team can book it, because they need it for the work.

Plans change, so the person who made a booking can cancel it until it starts, and so can the facilities team. That person gets an email when the booking is made and when it is cancelled, whoever cancels it.

The page of a room lists the bookings of a day in the order of their start. A private booking shows its title only to the person who made it. Everyone else sees "Private".
END
cat > src/rooms.js <<'END'
// A user has an id, an email and a team. A room has an id, a name and closedForRepair.
const rooms = new Map([
  ["oslo", { id: "oslo", name: "Oslo", closedForRepair: false }],
  ["rome", { id: "rome", name: "Rome", closedForRepair: true }],
]);

export const findRoom = (id) => rooms.get(id);
END
git add -A
git commit -q -m "Add rooms and the spec for bookings"
git switch -q -c bookings
cat > src/bookings.js <<'END'
import { findRoom } from "./rooms.js";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const SHORTEST = 15 * MINUTE;
const LONGEST = 4 * 60 * MINUTE;
const DAYS_AHEAD = 60;

export class BookingError extends Error {}

const dayOf = (time) => Math.floor(time / DAY);

/** Times are in milliseconds, and days are UTC days. `sendEmail` takes an address and a text. */
export function createBookings({ sendEmail, clock = Date.now }) {
  const bookings = [];
  let nextId = 1;

  function book(user, { roomId, start, end, title, isPrivate = false }) {
    const now = clock();
    const room = findRoom(roomId);
    if (!room) throw new BookingError("There is no such room");
    if (room.closedForRepair) throw new BookingError(`${room.name} is closed for repair`);
    if (start % (15 * MINUTE) !== 0) throw new BookingError("A booking starts on a quarter of an hour");
    const length = end - start;
    if (length < SHORTEST || length >= LONGEST) throw new BookingError("A booking takes 15 minutes to 4 hours");
    if (start < now) throw new BookingError("This time has passed");
    if (dayOf(start) - dayOf(now) > DAYS_AHEAD) throw new BookingError("You can book up to 60 days ahead");
    if (bookings.some((b) => b.roomId === roomId && start < b.end && b.start < end)) throw new BookingError(`${room.name} is taken at that time`);

    const booking = { id: nextId++, roomId, start, end, title, isPrivate, owner: user };
    bookings.push(booking);
    sendEmail(user.email, `You booked ${room.name}: ${title}`);
    return booking;
  }

  function cancel(user, id) {
    const index = bookings.findIndex((b) => b.id === id);
    if (index === -1) throw new BookingError("There is no such booking");
    const booking = bookings[index];
    if (booking.owner.id !== user.id && user.team !== "facilities") throw new BookingError("This is not your booking");
    if (booking.start <= clock()) throw new BookingError("This booking has started");
    bookings.splice(index, 1);
  }

  function listDay(user, roomId, day) {
    const from = dayOf(day) * DAY;
    return bookings
      .filter((b) => b.roomId === roomId && b.start < from + DAY && from < b.end)
      .sort((a, b) => a.start - b.start)
      .map((b) => ({ id: b.id, start: b.start, end: b.end, title: b.isPrivate && b.owner.id !== user.id ? "Private" : b.title }));
  }

  return { book, cancel, listDay };
}
END
cat > test/bookings.test.js <<'END'
import assert from "node:assert/strict";
import test from "node:test";
import { createBookings } from "../src/bookings.js";

const at = (time) => Date.parse(`2026-03-02T${time}:00Z`);
const ada = { id: 1, email: "ada@example.com", team: "sales" };
const ben = { id: 2, email: "ben@example.com", team: "sales" };
const setup = () => {
  const emails = [];
  return { emails, app: createBookings({ sendEmail: (...email) => emails.push(email), clock: () => at("08:00") }) };
};
const slot = (start, end, more = {}) => ({ roomId: "oslo", start: at(start), end: at(end), title: "Plan", ...more });

test("books a room and tells the person", () => {
  const { app, emails } = setup();
  app.book(ada, slot("09:00", "10:00"));
  assert.deepEqual(emails, [["ada@example.com", "You booked Oslo: Plan"]]);
});

test("refuses a booking that overlaps, and takes the one right after", () => {
  const { app } = setup();
  app.book(ada, slot("09:00", "10:00"));
  assert.throws(() => app.book(ben, slot("09:45", "10:15")), /taken/);
  app.book(ben, slot("10:00", "11:00"));
});

test("refuses a booking of a whole day, and a room under repair", () => {
  const { app } = setup();
  assert.throws(() => app.book(ada, slot("09:00", "17:00")), /4 hours/);
  assert.throws(() => app.book(ada, slot("09:00", "10:00", { roomId: "rome" })), /repair/);
});

test("cancels a booking, and hides a private title", () => {
  const { app } = setup();
  const first = app.book(ada, slot("09:00", "10:00", { isPrivate: true }));
  assert.equal(app.listDay(ben, "oslo", at("00:00"))[0].title, "Private");
  app.cancel(ada, first.id);
  assert.deepEqual(app.listDay(ada, "oslo", at("00:00")), []);
});
END
git add -A
git commit -q -m "Add room bookings"
