const priorities = new Set(["Low", "Medium", "High"]);
const statuses = new Set(["Pending", "In Progress", "Completed"]);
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
  if (has("repeat")) {
    if (!["none", "daily", "weekly", "monthly"].includes(body.repeat)) throw new Error("Invalid repeat schedule.");
    input.repeat = body.repeat;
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

export function nextOccurrence(date, repeat, now = new Date(), anchorDay) {
  if (!["daily", "weekly", "monthly"].includes(repeat)) return null;
  const start = date ? new Date(date) : new Date(now);
  if (Number.isNaN(start.getTime())) return null;
  const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  if (repeat === "monthly") {
    const day = Number.isInteger(anchorDay) && anchorDay >= 1 && anchorDay <= 31 ? anchorDay : next.getUTCDate();
    next.setUTCDate(1);
    do {
      next.setUTCMonth(next.getUTCMonth() + 1);
      const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
      next.setUTCDate(Math.min(day, last));
      if (next > new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))) break;
      next.setUTCDate(1);
    } while (true);
    return next;
  } else next.setUTCDate(next.getUTCDate() + (repeat === "weekly" ? 7 : 1));
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  while (next <= today) {
    next.setUTCDate(next.getUTCDate() + (repeat === "weekly" ? 7 : 1));
  }
  return next;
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
          { $set: { ...input, ...(input.dueDate ? { repeatDay: input.dueDate.getUTCDate() } : {}) } },
          { new: true, runValidators: true }
        );
        if (!task) return missing(res);
        if (input.status && input.status !== "Completed" && req.body.undoCompletion === true) {
          // Remove only a generated occurrence that has not been edited in another tab.
          await Task.deleteOne({ user: req.user.id, recurrenceSource: task._id, status: "Pending",
            $expr: { $eq: ["$createdAt", "$updatedAt"] } });
        }
        if (input.status === "Completed" && task.repeat && task.repeat !== "none") {
          const anchorDay = task.repeatDay || (task.dueDate ? new Date(task.dueDate).getUTCDate() : new Date().getUTCDate());
          const dueDate = nextOccurrence(task.dueDate, task.repeat, new Date(), anchorDay);
          await Task.updateOne(
            { user: req.user.id, recurrenceSource: task._id },
            { $setOnInsert: {
              user: req.user.id, recurrenceSource: task._id, title: task.title,
              description: task.description, priority: task.priority,
              category: task.category, tags: task.tags, repeat: task.repeat, repeatDay: anchorDay,
              subtasks: task.subtasks?.map(sub => ({ title: sub.title, done: false })) || [],
              status: "Pending", dueDate,
            } },
            { upsert: true }
          ).catch(error => { if (error.code !== 11000) throw error; });
        }
        return res.json(task);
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
