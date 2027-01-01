import { test } from "node:test";
import assert from "node:assert/strict";
import { createTaskHandlers, taskInput } from "../services/taskHandlers.js";

const owner = "aaaaaaaaaaaaaaaaaaaaaaaa";
const other = "bbbbbbbbbbbbbbbbbbbbbbbb";
const id = "cccccccccccccccccccccccc";
const request = (body = {}, user = owner, taskId = id) => ({
  user: { id: user }, params: { id: taskId }, body,
});
const response = () => ({
  code: 200, body: undefined,
  status(code) { this.code = code; return this; },
  json(body) { this.body = body; return this; },
});

test("accept only editable fields; preserve full-form compatibility", () => {
  assert.deepEqual(taskInput({ title: " Work ", user: other, _id: id, $set: { user: other } }), { title: "Work" });
  assert.deepEqual(taskInput({ status: "Completed", dueDate: "" }, { partial: true }), { status: "Completed", dueDate: null });
});
test("reject invalid task values", () => {
  for (const body of [{title:" "}, {title:"ok",priority:"Urgent"}, {title:"ok",status:"Unknown"}, {title:"ok",dueDate:"invalid"}, {title:"ok",description:42}]) {
    assert.throws(() => taskInput(body));
  }
});
test("create always uses authenticated owner", async () => {
  const handlers = createTaskHandlers({ create: async data => data });
  const res = response();
  await handlers.create(request({ title: "Task", user: other }), res);
  assert.equal(res.code, 201);
  assert.equal(res.body.user, owner);
});
test("list scopes queries to authenticated owner", async () => {
  const handlers = createTaskHandlers({ find: filter => {
    assert.deepEqual(filter, { user: owner });
    return { sort: async () => [] };
  } });
  const res = response(); await handlers.list(request(), res);
  assert.deepEqual(res.body, []);
});
test("update scopes by ID and owner, validates, and permits only safe fields", async () => {
  const handlers = createTaskHandlers({ findOneAndUpdate: async (filter, change, opts) => {
    assert.deepEqual(filter, { _id: id, user: owner });
    assert.deepEqual(change, { $set: { status: "Completed" } });
    assert.equal(opts.runValidators, true);
    return { _id: id, status: "Completed" };
  } });
  const res = response();
  await handlers.update(request({ status: "Completed", user: other }), res);
  assert.equal(res.body.status, "Completed");
});
test("another user's task and missing tasks both return 404", async () => {
  const task = { _id: id, user: other };
  const handlers = createTaskHandlers({
    findOneAndUpdate: async filter => filter.user === task.user ? task : null,
    findOneAndDelete: async filter => filter.user === task.user ? task : null,
  });
  for (const handler of [handlers.update, handlers.remove]) {
    const res = response();
    await handler(request({ status: "Completed" }), res);
    assert.equal(res.code, 404);
  }
});
test("delete succeeds only with owner-scoped filter", async () => {
  const handlers = createTaskHandlers({ findOneAndDelete: async filter => {
    assert.deepEqual(filter, { _id: id, user: owner });
    return { _id: id };
  } });
  const res = response();
  await handlers.remove(request(), res);
  assert.equal(res.code, 200);
});
test("invalid IDs and empty edits return 400 without calling the model", async () => {
  const handlers = createTaskHandlers({});
  const invalid = response();
  await handlers.remove(request({}, owner, "not-an-id"), invalid);
  assert.equal(invalid.code, 400);
  const empty = response();
  await handlers.update(request({user:other}), empty);
  assert.equal(empty.code, 400);
});
test("missing user is rejected before accessing the database", async () => {
  const handlers = createTaskHandlers({});
  for (const handler of Object.values(handlers)) {
    const res = response();
    await handler({ params: { id }, body: {} }, res);
    assert.equal(res.code, 401);
  }
});
test("database failure returns sanitized error", async () => {
  const handlers = createTaskHandlers({ findOneAndDelete: async () => { throw new Error("Sensitive DB diagnostic"); } });
  const res = response();
  await handlers.remove(request(), res);
  assert.equal(res.code, 500);
  assert.equal(res.body.error, "Unable to process the task request.");
});

test("task metadata is validated and scoped to editable fields", () => {
  assert.deepEqual(taskInput({ category: " Work ", tags: ["urgent", "urgent"], subtasks: [{ title: " Review ", done: false }] }, { partial: true }), {
    category: "Work", tags: ["urgent"], subtasks: [{ title: "Review", done: false }],
  });
  assert.throws(() => taskInput({ tags: Array(9).fill("x") }, { partial: true }), /tags/);
  assert.throws(() => taskInput({ subtasks: [{ title: "x", done: "yes" }] }, { partial: true }), /subtasks/);
});

test("repeat dates advance and completion creates one owned successor", async () => {
  const { nextOccurrence } = await import("../services/taskHandlers.js");
  assert.equal(nextOccurrence("2026-01-31", "monthly", new Date("2026-02-01")).toISOString().slice(0, 10), "2026-02-28");
  assert.equal(nextOccurrence("2026-01-31", "monthly", new Date("2026-03-01")).toISOString().slice(0, 10), "2026-03-31");
  assert.equal(nextOccurrence("2026-02-28", "monthly", new Date("2026-03-01"), 31).toISOString().slice(0, 10), "2026-03-31");
  assert.equal(nextOccurrence("2026-12-01", "weekly", new Date("2026-12-30")).toISOString().slice(0, 10), "2027-01-05");
  let upserts = 0;
  const handlers = createTaskHandlers({
    findOneAndUpdate: async () => ({ _id: id, title: "Repeat", dueDate: "2027-01-01", repeat: "daily", tags: [], subtasks: [] }),
    updateOne: async (filter, update, options) => {
      assert.equal(filter.user, owner);
      assert.equal(filter.recurrenceSource, id);
      assert.equal(options.upsert, true);
      assert.equal(update.$setOnInsert.status, "Pending");
      upserts++;
    },
  });
  const res = response();
  await handlers.update(request({ status: "Completed" }), res);
  assert.equal(res.code, 200);
  assert.equal(upserts, 1);
});

test("undoing completion removes only an untouched generated task", async () => {
  let removed = false;
  const handlers = createTaskHandlers({
    findOneAndUpdate: async () => ({ _id: id, repeat: "weekly", status: "Pending" }),
    deleteOne: async filter => {
      assert.equal(filter.user, owner);
      assert.equal(filter.recurrenceSource, id);
      assert.equal(filter.status, "Pending");
      assert.deepEqual(filter.$expr, { $eq: ["$createdAt", "$updatedAt"] });
      removed = true;
    },
  });
  const res = response();
  await handlers.update(request({ status: "Pending", undoCompletion: true }), res);
  assert.equal(res.code, 200);
  assert.equal(removed, true);
});

test("In Progress is a valid status and undoing back to it removes the generated task", async () => {
  assert.deepEqual(taskInput({ status: "In Progress" }, { partial: true }), { status: "In Progress" });
  let removals = 0;
  const handlers = createTaskHandlers({
    findOneAndUpdate: async () => ({ _id: id, repeat: "weekly", status: "In Progress" }),
    deleteOne: async () => { removals++; },
  });
  await handlers.update(request({ status: "In Progress" }), response());
  assert.equal(removals, 0);
  await handlers.update(request({ status: "In Progress", undoCompletion: true }), response());
  assert.equal(removals, 1);
});
