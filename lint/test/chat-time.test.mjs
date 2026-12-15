// The time under a row of a chat's list of conversations (src/chatTime.ts): calendar days, local time zone.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chatTime } from "../../src/chatTime.ts";

// the vi strings of src/locale.tsx
const t = {
  chatTimeOfDay: (at) => `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`,
  chatYesterday: "Hôm qua",
  chatDayBefore: "Hôm kia",
  chatWeekday: (day) => ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"][day],
  chatDate: (day, month, year) => `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}${year ? `/${year}` : ""}`,
};
// Friday 20 November 2026, 15:30, in whatever zone the test runs in
const now = new Date(2026, 10, 20, 15, 30);
const at = (days, h, m) => new Date(2026, 10, 20 - days, h, m).getTime();

test("today: the time alone, also for a clock a little ahead", () => {
  assert.equal(chatTime(at(0, 14, 5), now, t), "14:05");
  assert.equal(chatTime(at(0, 0, 0), now, t), "00:00");
  assert.equal(chatTime(now.getTime() + 60_000, now, t), "15:31");
});

test("yesterday and the day before are calendar days, not 24 hours", () => {
  assert.equal(chatTime(at(1, 14, 5), now, t), "Hôm qua 14:05");
  assert.equal(chatTime(at(1, 23, 59), now, t), "Hôm qua 23:59");
  assert.equal(chatTime(at(2, 9, 12), now, t), "Hôm kia 09:12");
  assert.equal(chatTime(new Date(2026, 10, 20, 0, 10).getTime(), new Date(2026, 10, 21, 0, 5), t), "Hôm qua 00:10");
});

test("the weekday for the days 3 to 6, then the date", () => {
  assert.equal(chatTime(at(3, 8, 0), now, t), "Thứ ba 08:00"); // Tue 17 Nov
  assert.equal(chatTime(at(6, 8, 0), now, t), "Thứ bảy 08:00"); // Sat 14 Nov
  assert.equal(chatTime(at(7, 9, 12), now, t), "13/11 09:12"); // a week ago: not "Friday", that is today's name
  assert.equal(chatTime(at(40, 9, 12), now, t), "11/10 09:12");
});

test("the year only when it is not this one", () => {
  assert.equal(chatTime(new Date(2025, 11, 31, 23, 5).getTime(), now, t), "31/12/2025 23:05");
  assert.equal(chatTime(new Date(2026, 0, 1, 7, 5).getTime(), now, t), "01/01 07:05");
});

test("a month across a clock change still counts calendar days", () => {
  const spring = new Date(2026, 2, 30, 12, 0); // after the March clock change in Europe and the US
  assert.equal(chatTime(new Date(2026, 2, 29, 12, 0).getTime(), spring, t), "Hôm qua 12:00");
  assert.equal(chatTime(new Date(2026, 2, 28, 12, 0).getTime(), spring, t), "Hôm kia 12:00");
});

test("no usable time: nothing is shown", () => {
  assert.equal(chatTime(undefined, now, t), "");
  assert.equal(chatTime(NaN, now, t), "");
  assert.equal(chatTime("1700000000000", now, t), "");
  assert.equal(chatTime(8.64e15 + 1, now, t), "");
});
