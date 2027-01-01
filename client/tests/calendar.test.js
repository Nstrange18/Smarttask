import { test } from "node:test";
import assert from "node:assert/strict";
import { firstWeekday, monthWeeks, shiftDay, shiftMonth, tasksByDay } from "../src/lib/calendar.js";

test("a month covers whole weeks for either week start", () => {
  const sunday = monthWeeks("2027-01-15", 0);
  assert.deepEqual([sunday[0][0], sunday.at(-1)[6], sunday.length], ["2026-12-27", "2027-02-06", 6]);
  const monday = monthWeeks("2027-01-15", 1);
  assert.deepEqual([monday[0][0], monday.at(-1)[6], monday.length], ["2026-12-28", "2027-01-31", 5]);
  // February 2027 fits exactly four Monday-first weeks.
  assert.equal(monthWeeks("2027-02-01", 1).length, 4);
  for (const week of [...sunday, ...monday]) assert.equal(week.length, 7);
});

test("days and months shift across year ends, leap days and short months", () => {
  assert.equal(shiftDay("2026-12-31", 1), "2027-01-01");
  assert.equal(shiftDay("2028-03-01", -1), "2028-02-29");
  assert.equal(shiftMonth("2027-01-31", 1), "2027-02-28");
  assert.equal(shiftMonth("2027-01-31", -2), "2026-11-30");
  assert.equal(firstWeekday("en-US"), 0);
});

test("tasks group by due day, open and urgent first, and bad dates count as undated", () => {
  const rows = [
    { _id: "done", status: "Completed", priority: "High", dueDate: "2027-01-05T00:00:00.000Z" },
    { _id: "low", status: "Pending", priority: "Low", dueDate: "2027-01-05" },
    { _id: "high", status: "In Progress", priority: "High", dueDate: "2027-01-05T00:00:00.000Z" },
    { _id: "none", status: "Pending", dueDate: null },
    { _id: "bad", status: "Pending", dueDate: "2027-02-31" },
  ];
  const days = tasksByDay(rows);
  assert.deepEqual(days.get("2027-01-05").map(task => task._id), ["high", "low", "done"]);
  assert.deepEqual(days.get("").map(task => task._id), ["none", "bad"]);
});
