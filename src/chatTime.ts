// The muted time of a row in a chat's list of conversations (docs/DESIGN_SYSTEM.md §14b "History list"): "14:05" today,
// "Hôm qua 14:05", "Hôm kia 09:12", the weekday within a week, "12/11 09:12" older (with the year when it is not this
// year). Calendar days in the local time zone, not hours: 00:10 is "yesterday" to a message of 23:50.
import type { SemiStrings } from "./locale";

type Words = Pick<SemiStrings, "chatTimeOfDay" | "chatYesterday" | "chatDayBefore" | "chatWeekday" | "chatDate">;

/** Calendar days from `then` to `now` (0 = the same day), whatever the length of the days between (clock changes). */
const daysBetween = (now: Date, then: Date) =>
  Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(then.getFullYear(), then.getMonth(), then.getDate())) / 86_400_000);

/** The time to show for a message sent at `at` (ms since 1970), or "" when `at` is not a time. */
export function chatTime(at: unknown, now: number | Date, t: Words): string {
  if (typeof at !== "number" || !Number.isFinite(at)) return "";
  const then = new Date(at);
  const today = new Date(now);
  if (Number.isNaN(then.getTime())) return "";
  const time = t.chatTimeOfDay(then);
  const days = daysBetween(today, then);
  if (days <= 0) return time; // today (a clock a little ahead of the server's is today too)
  if (days === 1) return `${t.chatYesterday} ${time}`;
  if (days === 2) return `${t.chatDayBefore} ${time}`;
  if (days < 7) return `${t.chatWeekday(then.getDay())} ${time}`;
  return `${t.chatDate(then.getDate(), then.getMonth() + 1, then.getFullYear() === today.getFullYear() ? undefined : then.getFullYear())} ${time}`;
}
