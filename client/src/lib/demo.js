export const isLocalDemo = import.meta.env.DEV && import.meta.env.MODE === "demo";
export const demoUser = { id: "local-demo", name: "Alex Morgan", email: "demo@example.test" };
export const demoToken = "smarttask-local-demo-only";

const day = offset => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
};

function seed() {
  return [
    { _id: "demo-1", title: "Review weekly priorities", description: "Choose the three tasks that will make the biggest difference.", dueDate: day(0), priority: "High", status: "Pending", category: "Planning", tags: ["weekly"], repeat: "weekly", subtasks: [{ title: "Choose three priorities", done: false }, { title: "Block focus time", done: false }] },
    { _id: "demo-2", title: "Prepare project handoff", description: "Review deliverables and gather feedback before sharing.", dueDate: day(1), priority: "High", status: "In Progress", category: "Work", tags: ["handoff"], subtasks: [{ title: "Review deliverables", done: false }] },
    { _id: "demo-3", title: "Update personal portfolio", description: "Refresh screenshots and write a short project summary.", dueDate: day(-1), priority: "Medium", status: "Pending" },
    { _id: "demo-4", title: "Organize project files", description: "Archive the materials from the last project.", dueDate: day(0), priority: "Low", status: "Completed" },
    { _id: "demo-5", title: "Plan the next sprint", description: "Break the work into achievable milestones.", dueDate: day(-1), priority: "Medium", status: "Completed" },
    { _id: "demo-6", title: "Read technical documentation", description: "Take notes and revisit the examples.", dueDate: null, priority: "Low", status: "Pending" },
  ];
}

let tasks;
const editedOccurrences = new Set();
let account = { ...demoUser };
function getTasks() {
  if (!tasks) tasks = seed();
  return tasks;
}

function nextDemoDate(value, repeat, anchorDay) {
  const start = value ? new Date(`${value.slice(0, 10)}T00:00:00Z`) : new Date();
  const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const today = day(0);
  if (repeat === "monthly") {
    const originalDay = anchorDay || next.getUTCDate();
    next.setUTCDate(1);
    let upcoming = false;
    while (!upcoming) {
      next.setUTCMonth(next.getUTCMonth() + 1);
      const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
      next.setUTCDate(Math.min(originalDay, last));
      upcoming = next.toISOString().slice(0, 10) > today;
      if (!upcoming) next.setUTCDate(1);
    }
  } else {
    do { next.setUTCDate(next.getUTCDate() + (repeat === "weekly" ? 7 : 1)); }
    while (next.toISOString().slice(0, 10) <= today);
  }
  return next.toISOString().slice(0, 10);
}

export function startDemoSession() {
  if (!isLocalDemo) throw new Error("Local demo mode is disabled.");
  localStorage.setItem("token", demoToken);
  localStorage.setItem("user", JSON.stringify(account));
  return account;
}

// Used only by Vite's local demo mode. No network or production credentials.
export async function demoAdapter(config) {
  if (!isLocalDemo) throw new Error("Local demo adapter is disabled.");
  await new Promise(resolve => setTimeout(resolve, 220));
  if (config.signal?.aborted) throw new Error("Request cancelled");
  const method = (config.method || "get").toLowerCase();
  const path = config.url;
  const result = (data, status = 200) => ({ data, status, statusText: String(status), headers: {}, config });
  const fail = (status, message) => {
    const error = new Error(message);
    error.config = config;
    error.response = result({ error: message, message }, status);
    throw error;
  };
  let data = config.data;
  if (typeof data === "string") {
    try { data = JSON.parse(data); } catch { fail(400, "Invalid request."); }
  }
  if (path === "/auth/login" || path === "/auth/signup") {
    return fail(400, "Use Open local demo on the landing page. Do not enter real credentials.");
  }
  if (localStorage.getItem("token") !== demoToken) return fail(401, "Open the local demo first.");
  if (path === "/tasks" && method === "get") return result([...getTasks()]);
  if (path === "/tasks" && method === "post") {
    if (!data?.title?.trim()) return fail(400, "Enter a task title.");
    const task = { ...data, _id: crypto.randomUUID() };
    getTasks().unshift(task);
    return result(task, 201);
  }
  if (path?.startsWith("/tasks/")) {
    const id = path.split("/").at(-1);
    const index = getTasks().findIndex(task => task._id === id);
    if (index < 0) return fail(404, "Task not found.");
    if (method === "put") {
      const previous = tasks[index];
      const { undoCompletion, ...fields } = data;
      if (previous.recurrenceSource) editedOccurrences.add(id);
      tasks[index] = { ...previous, ...fields, _id: id };
      if (fields.dueDate) tasks[index].repeatDay = Number(fields.dueDate.slice(8, 10));
      if (fields.status && fields.status !== "Completed" && undoCompletion) {
        tasks = tasks.filter(task => task.recurrenceSource !== id || editedOccurrences.has(task._id));
      }
      if (fields.status === "Completed" && tasks[index].repeat && tasks[index].repeat !== "none"
          && !tasks.some(task => task.recurrenceSource === id)) {
        const source = tasks[index];
        const repeatDay = source.repeatDay || (source.dueDate ? Number(source.dueDate.slice(8, 10)) : new Date().getDate());
        tasks.unshift({ ...source, _id: crypto.randomUUID(), recurrenceSource: id, repeatDay,
          dueDate: nextDemoDate(source.dueDate, source.repeat, repeatDay), status: "Pending",
          subtasks: (source.subtasks || []).map(sub => ({ title: sub.title, done: false })) });
      }
      return result(tasks.find(task => task._id === id));
    }
    if (method === "delete") {
      tasks.splice(index, 1);
      return result({ message: "Task deleted successfully" });
    }
  }
  if (path === "/auth/profile" && method === "put") {
    const photo = data.get("profilePhoto");
    if (photo instanceof File) {
      if (account.profilePic) URL.revokeObjectURL(account.profilePic);
      account.profilePic = URL.createObjectURL(photo);
    }
    account = { ...account, name: data.get("name") || account.name, email: data.get("email") || account.email };
    return result(account);
  }
  if (path === "/auth/change-password" && method === "put") return result({ message: "Demo password update simulated." });
  if (path === "/auth/delete-account" && method === "delete") {
    tasks = seed();
    editedOccurrences.clear();
    if (account.profilePic) URL.revokeObjectURL(account.profilePic);
    account = { ...demoUser };
    return result({ message: "Demo session reset." });
  }
  return fail(404, "Unavailable in the local demo.");
}
