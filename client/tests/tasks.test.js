import { test } from "node:test";
import assert from "node:assert/strict";
import { filterTasks, focusTasks, highlightParts, initialTaskForm, taskPayload, upsertTask, taskError, displayDueDate, boardColumns, taskStats } from "../src/lib/tasks.js";

const tasks = [
  { _id: "a", title: "Plan [work]", description: null, status: "Pending", priority: "Low", dueDate: null },
  { _id: "b", title: "Review", description: "work", status: "Pending", priority: "High", dueDate: "2026-12-29" },
  { _id: "c", title: "Done", description: "work", status: "Completed", priority: "Medium", dueDate: "2026-12-28" },
];
test("search is case-insensitive and safely handles a missing description", () => {
  assert.deepEqual(filterTasks(tasks, " WORK ").map(t => t._id), ["a", "b", "c"]);
  assert.deepEqual(filterTasks(tasks, "[").map(t => t._id), ["a"]);
});
test("filters combine with search without mutating initial task data", () => {
  assert.deepEqual(filterTasks(tasks, "work", { status: "Pending", priority: "High" }).map(t => t._id), ["b"]);
  assert.deepEqual(filterTasks(tasks, "", {}, "priority").map(t => t._id), ["b", "c", "a"]);
  assert.equal(tasks[0]._id, "a");
});
test("missing dates sort last in either direction", () => {
  assert.deepEqual(filterTasks(tasks, "", {}, "dateAsc").map(t => t._id), ["c", "b", "a"]);
  assert.deepEqual(filterTasks(tasks, "", {}, "dateDesc").map(t => t._id), ["b", "c", "a"]);
});
test("highlighting is literal and highlights every repeated match", () => {
  assert.deepEqual(highlightParts("A [x] [X]", "[x]").filter(p => p.match).map(p => p.text), ["[x]", "[X]"]);
  assert.equal(highlightParts("a\\b", "\\").filter(p => p.match).length, 1);
  assert.equal(highlightParts(null, "(").filter(p => p.match).length, 0);
});
test("editable payload excludes server-controlled fields and normalizes optional values", () => {
  assert.deepEqual(taskPayload({ _id: "a", user: "other", title: " Task ", description: null, dueDate: "2026-12-29T00:00:00.000Z", status: "Pending", priority: "High" }), {
    title: "Task", description: "", dueDate: "2026-12-29", status: "Pending", priority: "High", repeat: "none", category: "", tags: [], subtasks: [],
  });
  assert.equal(initialTaskForm(null).priority, "Medium");
  assert.throws(() => taskPayload({ title: " " }), /title/);
});
test("persisted responses update or insert exactly one task", () => {
  assert.equal(upsertTask(tasks, { ...tasks[0], status: "Completed" })[0].status, "Completed");
  assert.equal(upsertTask(tasks, { _id: "d" })[0]._id, "d");
  assert.throws(() => upsertTask(tasks, null));
  assert.equal(tasks[0].status, "Pending");
});
test("error messages and date presentation are safe for absent data", () => {
  assert.equal(taskError({ response: { data: { error: "Not found" } } }, "Fallback"), "Not found");
  assert.equal(taskError(new Error(), "Fallback"), "Fallback");
  assert.equal(displayDueDate(null), "No date");
  assert.equal(displayDueDate("invalid"), "No date");
});

test("overview statistics use real tasks and pending-only date counts", async () => {
  const { taskStats } = await import("../src/lib/tasks.js");
  const rows = [
    { status: "Pending", dueDate: "2026-12-29" },
    { status: "Pending", dueDate: "2026-12-28" },
    { status: "Completed", dueDate: "2026-12-29" },
    { status: "Pending", dueDate: null },
  ];
  assert.deepEqual(taskStats(rows, new Date(2026, 11, 29)), { total: 4, completed: 1, pending: 3, inProgress: 0, dueToday: 1, overdue: 1, percent: 25 });
  assert.equal(taskStats([]).percent, 0);
});

test("deadline groups use local calendar days and ignore completed work", () => {
  const now = new Date(2026, 11, 30, 0, 15);
  const rows = [...tasks, { _id: "d", dueDate: "2026-12-30T00:00:00.000Z", status: "Pending" },
    { _id: "e", dueDate: "2027-01-01", status: "Pending" },
    { _id: "f", dueDate: "2026-02-30", status: "Pending" }];
  for (const [deadline, expected] of Object.entries({ overdue: ["b"], today: ["d"], upcoming: ["e"], undated: ["a", "f"] })) {
    assert.deepEqual(filterTasks(rows, "", { deadline }, "", now).map(t => t._id), expected);
  }
  assert.deepEqual(filterTasks(rows, "review", { deadline: "overdue", priority: "Low" }, "", now), []);
});

test("Today focuses on open past-due and due-today work in separate groups", () => {
  const now = new Date(2026, 11, 30, 15, 0);
  const rows = [
    { _id: "today", title: "Today", status: "Pending", priority: "High", dueDate: "2026-12-30" },
    { _id: "past-low", title: "Past low", status: "Pending", priority: "Low", dueDate: "2026-12-29" },
    { _id: "past-high", title: "Past high", status: "Pending", priority: "High", dueDate: "2026-12-28" },
    { _id: "tomorrow", title: "Tomorrow", status: "Pending", dueDate: "2026-12-31" },
    { _id: "done", title: "Done", status: "Completed", dueDate: "2026-12-29" },
  ];
  assert.deepEqual(focusTasks(rows, "", {}, "priority", now).map(row => row._id), ["past-high", "past-low", "today"]);
  assert.deepEqual(focusTasks(rows, "Past", { priority: "Low" }, "", now).map(row => row._id), ["past-low"]);
});

test("board columns keep task order and never hide a task with an unknown status", () => {
  const rows = [{ _id: "1", status: "Completed" }, { _id: "2", status: "In Progress" }, { _id: "3" }, { _id: "4", status: "Pending" }, { _id: "5", status: "In Progress" }];
  assert.deepEqual(boardColumns(rows).map(column => [column.status, column.tasks.map(task => task._id)]), [
    ["Pending", ["3", "4"]], ["In Progress", ["2", "5"]], ["Completed", ["1"]],
  ]);
  assert.equal(boardColumns([]).length, 3);
});

test("in-progress work stays open and survives editing", () => {
  const now = new Date(2026, 11, 30);
  const task = { _id: "a", title: "Build", status: "In Progress", dueDate: "2026-12-29" };
  assert.equal(initialTaskForm(task).status, "In Progress");
  assert.deepEqual(focusTasks([task], "", {}, "", now), [task]);
  const stats = taskStats([task], now);
  assert.deepEqual([stats.pending, stats.inProgress, stats.overdue], [1, 1, 1]);
});
