const text = value => typeof value === "string" ? value : "";
export const taskStatuses = ["Pending", "In Progress", "Completed"];
const priorities = { High: 3, Medium: 2, Low: 1 };

// The local calendar day as "YYYY-MM-DD".
export function dateKey(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

// The day a task is due, or "" when it has no usable date.
export function taskDay(task) {
  const date = text(task?.dueDate).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().slice(0, 10) === date ? date : "";
}

export function deadlineGroup(task, now = new Date()) {
  if (task.status === "Completed") return "";
  const date = taskDay(task);
  if (!date) return "undated";
  const today = dateKey(now);
  return date < today ? "overdue" : date === today ? "today" : "upcoming";
}

export function filterTasks(tasks, searchTerm = "", filters = {}, sortType = "", now = new Date()) {
  const query = text(searchTerm).trim().toLowerCase();
  const due = task => {
    if (!task.dueDate) return null;
    const time = Date.parse(task.dueDate);
    return Number.isFinite(time) ? time : null;
  };
  return tasks.filter(task => {
    const matches = !query || text(task.title).toLowerCase().includes(query)
      || text(task.description).toLowerCase().includes(query)
      || text(task.category).toLowerCase().includes(query)
      || (task.tags || []).some(tag => text(tag).toLowerCase().includes(query));
    return matches && (!filters.deadline || deadlineGroup(task, now) === filters.deadline)
      && (!filters.status || filters.status === task.status)
      && (!filters.priority || filters.priority === task.priority)
      && (!filters.category || filters.category === task.category);
  }).sort((a, b) => {
    if (sortType === "priority") return (priorities[b.priority] || 0) - (priorities[a.priority] || 0);
    if (sortType === "dateAsc" || sortType === "dateDesc") {
      const x = due(a), y = due(b);
      if (x === null) return y === null ? 0 : 1;
      if (y === null) return -1;
      return sortType === "dateAsc" ? x - y : y - x;
    }
    return 0;
  });
}

// Unknown or missing statuses stay visible in the first column.
export function boardColumns(tasks) {
  const columns = taskStatuses.map(status => ({ status, tasks: [] }));
  for (const task of tasks) columns[Math.max(0, taskStatuses.indexOf(task.status))].tasks.push(task);
  return columns;
}

export function focusTasks(tasks, searchTerm = "", filters = {}, sortType = "", now = new Date()) {
  return ["overdue", "today"].flatMap(group => filterTasks(
    tasks.filter(task => deadlineGroup(task, now) === group), searchTerm, filters, sortType || "dateAsc", now
  ));
}

// Match literal user input, not an executable regular expression.
export function highlightParts(value, query) {
  const source = text(value);
  const term = text(query).trim();
  if (!term) return [{ text: source, match: false }];
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pieces = source.split(new RegExp("(" + escaped + ")", "gi"));
  return pieces.map((part, index) => ({ text: part, match: index % 2 === 1 }));
}

export function initialTaskForm(task) {
  return {
    title: text(task?.title),
    description: text(task?.description),
    dueDate: text(task?.dueDate).slice(0, 10),
    status: taskStatuses.includes(task?.status) ? task.status : "Pending",
    priority: Object.hasOwn(priorities, task?.priority) ? task.priority : "Medium",
    repeat: ["daily", "weekly", "monthly"].includes(task?.repeat) ? task.repeat : "none",
    category: text(task?.category),
    tags: Array.isArray(task?.tags) ? [...task.tags] : [],
    subtasks: Array.isArray(task?.subtasks) ? task.subtasks.map(sub => ({ title: sub.title, done: Boolean(sub.done) })) : [],
  };
}

export function taskPayload(form) {
  const payload = initialTaskForm(form);
  payload.title = payload.title.trim();
  if (!payload.title) throw new Error("Enter a task title.");
  return payload;
}

export function upsertTask(tasks, task) {
  if (!task || typeof task._id !== "string" || !task._id) throw new Error("The server returned an invalid task.");
  const exists = tasks.some(item => item._id === task._id);
  return exists ? tasks.map(item => item._id === task._id ? task : item) : [task, ...tasks];
}

export function taskError(error, fallback) {
  const message = error?.response?.data?.error || error?.response?.data?.message;
  return typeof message === "string" && message.trim() ? message : fallback;
}

export function statusLabel(status) {
  return status === "In Progress" ? "In progress" : status;
}

export function displayDueDate(value) {
  if (!value) return "No date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "No date" : date.toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
  });
}

export function taskStats(tasks, now = new Date()) {
  const total = tasks.length;
  const completed = tasks.filter(task => task.status === "Completed").length;
  const pending = total - completed;
  const inProgress = tasks.filter(task => task.status === "In Progress").length;
  const groups = tasks.map(task => deadlineGroup(task, now));
  const dueToday = groups.filter(group => group === "today").length;
  const overdue = groups.filter(group => group === "overdue").length;
  return { total, completed, pending, inProgress, dueToday, overdue, percent: total ? Math.round(completed / total * 100) : 0 };
}
