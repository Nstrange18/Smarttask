const priorities = new Set(["Low", "Medium", "High"]);
const statuses = new Set(["Pending", "Completed"]);
const objectId = /^[a-f\d]{24}$/i;

export function taskInput(body, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new Error("Provide a task object.");
  }
  const input = {};
  const has = key => Object.hasOwn(body, key);
  if (has("title") || !partial) {
    if (typeof body.title !== "string" || !body.title.trim()) {
      throw new Error("Task title is required.");
    }
    input.title = body.title.trim();
  }
  if (has("description")) {
    if (typeof body.description !== "string") throw new Error("Description must be text.");
    input.description = body.description;
  }
  if (has("priority")) {
    if (!priorities.has(body.priority)) throw new Error("Invalid task priority.");
    input.priority = body.priority;
  }
  if (has("status")) {
    if (!statuses.has(body.status)) throw new Error("Invalid task status.");
    input.status = body.status;
  }
  if (has("category")) {
    if (typeof body.category !== "string" || body.category.trim().length > 40) throw new Error("Invalid category.");
    input.category = body.category.trim();
  }
  if (has("tags")) {
    if (!Array.isArray(body.tags) || body.tags.length > 8 ||
        body.tags.some(tag => typeof tag !== "string" || !tag.trim() || tag.trim().length > 24)) throw new Error("Invalid tags.");
    input.tags = [...new Set(body.tags.map(tag => tag.trim()))];
  }
  if (has("subtasks")) {
    if (!Array.isArray(body.subtasks) || body.subtasks.length > 20 ||
        body.subtasks.some(sub => !sub || typeof sub.title !== "string" || !sub.title.trim() ||
          sub.title.trim().length > 100 || typeof sub.done !== "boolean")) throw new Error("Invalid subtasks.");
    input.subtasks = body.subtasks.map(sub => ({ title: sub.title.trim(), done: sub.done }));
  }
  if (has("dueDate")) {
    if (body.dueDate === "" || body.dueDate === null) {
      input.dueDate = null;
    } else {
      if (typeof body.dueDate !== "string" || Number.isNaN(Date.parse(body.dueDate))) {
        throw new Error("Invalid task due date.");
      }
      input.dueDate = new Date(body.dueDate);
    }
  }
  return input;
}

export function createTaskHandlers(Task) {
  const invalidId = (req, res) => {
    if (typeof req.params.id === "string" && objectId.test(req.params.id)) return false;
    res.status(400).json({ error: "Invalid task ID." });
    return true;
  };
  const missing = res => res.status(404).json({ error: "Task not found." });
  const failure = res => res.status(500).json({ error: "Unable to process the task request." });
  const authorized = (req, res) => {
    if (typeof req.user?.id === "string" && objectId.test(req.user.id)) return true;
    res.status(401).json({ error: "Not authorized." });
    return false;
  };
  return {
    async create(req, res) {
      if (!authorized(req, res)) return;
      let input;
      try { input = taskInput(req.body); }
      catch (error) { return res.status(400).json({ error: error.message }); }
      try {
        const task = await Task.create({ ...input, user: req.user.id });
        return res.status(201).json(task);
      } catch { return failure(res); }
    },
    async list(req, res) {
      if (!authorized(req, res)) return;
      try {
        const tasks = await Task.find({ user: req.user.id }).sort({ createdAt: -1 });
        return res.json(tasks);
      } catch { return failure(res); }
    },
    async update(req, res) {
      if (!authorized(req, res) || invalidId(req, res)) return;
      let input;
      try {
        input = taskInput(req.body, { partial: true });
        if (!Object.keys(input).length) throw new Error("No editable task fields supplied.");
      } catch (error) { return res.status(400).json({ error: error.message }); }
      try {
        const task = await Task.findOneAndUpdate(
          { _id: req.params.id, user: req.user.id },
          { $set: input },
          { new: true, runValidators: true }
        );
        return task ? res.json(task) : missing(res);
      } catch { return failure(res); }
    },
    async remove(req, res) {
      if (!authorized(req, res) || invalidId(req, res)) return;
      try {
        const task = await Task.findOneAndDelete({ _id: req.params.id, user: req.user.id });
        return task ? res.json({ message: "Task deleted successfully" }) : missing(res);
      } catch { return failure(res); }
    },
  };
}
