import { createElement, Fragment, useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiEdit2, FiTrash2, FiPlus, FiCheck, FiCheckCircle, FiClock, FiCalendar, FiSun, FiLayers, FiSearch, FiFilter, FiArrowRight, FiInbox, FiAlertCircle, FiTrendingUp } from "react-icons/fi";
import TaskBoard from "../component/TaskBoard.jsx";
import TaskCalendar from "../component/TaskCalendar.jsx";
import TaskForm from "./TaskForm.jsx";
import api from "../api/axios.js";
import { toast } from "sonner";
import { AnimatePresence, motion as Motion, useReducedMotion } from "motion/react";
import Button from "../components/ui/button.jsx";
import ConfirmDialog from "../components/ui/alert-dialog.jsx";
import { cardVariants, motionSettings } from "../lib/motion.js";
import { formatDay } from "../lib/calendar.js";
import { initialTaskForm, dateKey, deadlineGroup, taskDay, displayDueDate, statusLabel, filterTasks, focusTasks, highlightParts, taskError, upsertTask, taskStats } from "../lib/tasks.js";

const deadlines = [["", "All dates"], ["overdue", "Overdue"], ["today", "Today"], ["upcoming", "Upcoming"], ["undated", "No date"]];
const defaults = { status: "", priority: "", deadline: "" };

function Overview({ tasks, loading, loadError, now }) {
  const stats = taskStats(tasks, now);
  const reduced = useReducedMotion();
  const ready = !loading && !loadError;
  const cards = [
    { label: "Total tasks", value: stats.total, hint: "All your tasks", icon: FiLayers, color: "violet" },
    { label: "Completed", value: stats.completed, hint: "Checked off", icon: FiCheckCircle, color: "green" },
    { label: "Pending", value: stats.pending, hint: ready && stats.inProgress ? `${stats.inProgress} in progress` : "Still to do", icon: FiClock, color: "blue" },
    { label: "Due today", value: stats.dueToday, hint: ready && stats.overdue ? `${stats.overdue} overdue` : "Pending tasks due today", icon: FiCalendar, color: "amber" },
  ];
  return (
    <>
      <section className="st-stat-grid" aria-label="Task overview">
        {cards.map(({ label, value, hint, icon: Icon, color }, index) => (
          <Motion.div className="st-stat-card" key={label}
            initial={reduced ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: .25, delay: Math.min(index * .045, .12) }}>
            <div className="st-stat-top"><span>{label}</span><span className={`st-stat-icon st-tone-${color}`}>{createElement(Icon, { size: 19, "aria-hidden": true })}</span></div>
            <AnimatePresence mode="popLayout" initial={false}>
              <Motion.strong key={ready ? value : "loading"} initial={reduced ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={reduced ? undefined : { opacity: 0, y: -5 }} transition={{ duration: .18 }}>{ready ? value : "—"}</Motion.strong>
            </AnimatePresence>
            <small>{hint}</small>
          </Motion.div>
        ))}
      </section>
      <section className="st-progress-panel" aria-label="Task completion">
        <div className="st-progress-info"><span className="st-progress-icon"><FiTrendingUp size={23} /></span><div><h2>Keep your momentum.</h2><p>{ready ? (stats.total ? `${stats.completed} of ${stats.total} tasks completed` : "Complete your first task to start tracking progress.") : "Your progress will appear here."}</p></div></div>
        <div className="st-progress-meter"><div className="st-progress-caption"><span>Overall completion</span><strong>{ready ? `${stats.percent}%` : "—"}</strong></div><div className="st-progress-track" role="progressbar" aria-label="Overall completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={ready ? stats.percent : undefined}><Motion.div initial={false} animate={{ width: `${ready ? stats.percent : 0}%` }} transition={reduced ? { duration: 0 } : motionSettings.spring} /></div></div>
      </section>
    </>
  );
}

export default function TaskList({ initialCreateOpen = false, user, view = "overview" }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [deleteTask, setDeleteTask] = useState(null);
  const reduced = useReducedMotion();
  const [isModalOpen, setIsModalOpen] = useState(initialCreateOpen);
  const [editingTask, setEditingTask] = useState(null);
  const [calendarDay, setCalendarDay] = useState(() => dateKey(new Date()));
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState(defaults);
  const [showFilters, setShowFilters] = useState(false);
  const [sortType, setSortType] = useState("");
  const [busyTask, setBusyTask] = useState(null);
  const actionLock = useRef(false);
  const undo = useRef(null);
  const active = useRef(false);
  const [celebration, setCelebration] = useState(null);
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    active.current = true;
    const refresh = () => setTime(new Date());
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      active.current = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      if (undo.current) toast.dismiss(undo.current);
      undo.current = null;
    };
  }, []);
  useEffect(() => {
    if (!celebration) return;
    const timer = setTimeout(() => setCelebration(null), 550);
    return () => clearTimeout(timer);
  }, [celebration]);
  function clearUndo() {
    if (undo.current) toast.dismiss(undo.current);
    undo.current = null;
  }
  async function refreshTasks() {
    try {
      const { data } = await api.get("/tasks");
      if (active.current && Array.isArray(data)) setTasks(data);
    } catch {
      if (active.current) toast.error("Could not refresh tasks. Reload to see the latest list.");
    }
  }
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    api.get("/tasks", { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      if (!Array.isArray(data)) throw new Error("Invalid task list response");
      setTasks(data);
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(taskError(error, "Unable to load tasks. Please try again."));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry]);

  const overdue = view === "overdue";
  const today = view === "today";
  const board = view === "board";
  const calendar = view === "calendar";
  const processedTasks = today ? focusTasks(tasks, searchTerm, filters, sortType, time)
    : filterTasks(tasks, searchTerm, overdue ? { ...filters, deadline: "overdue" } : filters, sortType, time);
  const focusOverdue = tasks.filter(task => deadlineGroup(task, time) === "overdue").length;
  const focusToday = tasks.filter(task => deadlineGroup(task, time) === "today").length;
  const handleFilter = (type, value) => setFilters(prev => ({ ...prev, [type]: value }));
  const highlightText = value => highlightParts(value, searchTerm).map((part, i) => (
    part.match ? <mark key={i} className="st-highlight">{part.text}</mark> : part.text
  ));
  const firstName = (user?.name || "there").trim().split(/\s+/)[0];
  function resetFilters() {
    setSearchTerm("");
    setFilters(defaults);
    setSortType("");
  }
  const greeting = time.getHours() < 12 ? "Good morning" : time.getHours() < 18 ? "Good afternoon" : "Good evening";
  const overview = view === "overview";
  const categories = [...new Set(tasks.map(task => task.category).filter(Boolean))].sort();
  const filterCount = [filters.status, filters.priority, filters.category, sortType].filter(Boolean).length;
  const hasFilters = Boolean(searchTerm || filters.status || filters.priority || filters.category || filters.deadline || sortType);

  function closeForm() {
    setIsModalOpen(false);
    if (initialCreateOpen) navigate("/dashboard/tasks", { replace: true });
  }
  function handleCreate() {
    if (actionLock.current) return;
    clearUndo();
    setEditingTask(null);
    setIsModalOpen(true);
  }
  function offerUndo(message, title, previous, patch, undoCompletion = false) {
    if (!active.current) return;
    clearUndo();
    const notice = toast.success(message, {
      description: title,
      duration: 6000,
      action: { label: "Undo", onClick: () => {
        if (active.current && undo.current === notice) restore(previous, patch, undoCompletion);
      } },
    });
    undo.current = notice;
  }

  async function restore(previous, patch, undoCompletion) {
    if (actionLock.current) return;
    clearUndo();
    setCelebration(null);
    actionLock.current = true;
    setBusyTask(previous._id);
    try {
      // A hard-deleted task gets a fresh server ID. Never submit ownership or IDs.
      const { data } = patch
        ? await api.put(`/tasks/${previous._id}`, undoCompletion ? { ...patch, undoCompletion: true } : patch)
        : await api.post("/tasks", initialTaskForm(previous));
      if (!active.current) return;
      if (!data?._id || (patch && data._id !== previous._id)) throw new Error("Invalid task response");
      setTasks(prev => upsertTask(prev, data));
      if (patch?.status) refreshTasks();
      toast.success(patch ? "Change undone." : "Task restored.");
    } catch (error) {
      if (active.current) toast.error("Couldn’t undo", {
        description: taskError(error, "Check your task list and try again."),
      });
    } finally {
      actionLock.current = false;
      setBusyTask(null);
    }
  }

  function applyUpdate(previous, updated, notice) {
    setTasks(prev => upsertTask(prev, updated));
    if (previous.status !== updated.status && updated.repeat && updated.repeat !== "none") refreshTasks();
    const before = initialTaskForm(previous);
    const after = initialTaskForm(updated);
    const patch = Object.fromEntries(Object.entries(before).filter(([key, value]) => after[key] !== value));
    if (!Object.keys(patch).length) {
      toast.success("Task updated.");
      return;
    }
    const moved = previous.status !== updated.status;
    const completed = moved && updated.status === "Completed";
    const reopened = moved && previous.status === "Completed";
    if (completed && !reduced) setCelebration(updated._id);
    const message = notice || (completed ? "Task completed" : reopened ? "Task reopened." : moved ? `Moved to ${statusLabel(updated.status)}.` : "Task updated.");
    offerUndo(message, updated.title, previous, patch, completed);
  }

  async function handleDelete(task) {
    if (actionLock.current) return;
    clearUndo();
    setCelebration(null);
    actionLock.current = true;
    setBusyTask(task._id);
    try {
      await api.delete(`/tasks/${task._id}`);
      if (!active.current) return;
      setTasks(prev => prev.filter(item => item._id !== task._id));
      offerUndo("Task deleted.", task.title, task, null);
    } catch (error) {
      throw new Error(taskError(error, "Unable to delete task. Please try again."));
    } finally { actionLock.current = false; setBusyTask(null); }
  }

  // Dragged tasks land immediately and go back if saving fails.
  async function saveChange(task, patch, { optimistic = false, confirmed, notice }) {
    if (actionLock.current) return;
    clearUndo();
    setCelebration(null);
    actionLock.current = true;
    setBusyTask(task._id);
    if (optimistic) setTasks(prev => upsertTask(prev, { ...task, ...patch }));
    try {
      const { data } = await api.put(`/tasks/${task._id}`, patch);
      if (!active.current) return;
      if (!data || data._id !== task._id || !confirmed(data)) throw new Error("Invalid task response");
      applyUpdate(task, data, notice);
    } catch (error) {
      if (!active.current) return;
      if (optimistic) setTasks(prev => upsertTask(prev, task));
      toast.error(taskError(error, "Unable to update task. Please try again."));
    } finally { actionLock.current = false; setBusyTask(null); }
  }
  function handleStatus(task, status, { optimistic = false } = {}) {
    if (task.status !== status) saveChange(task, { status }, { optimistic, confirmed: data => data.status === status });
  }
  function handleReschedule(task, day) {
    saveChange(task, { dueDate: day }, { optimistic: true, confirmed: data => taskDay(data) === day, notice: `Moved to ${formatDay(day)}.` });
  }
  async function handleSubtask(task, index) {
    if (actionLock.current) return;
    clearUndo();
    actionLock.current = true;
    setBusyTask(task._id);
    try {
      const subtasks = task.subtasks.map((sub, i) => ({ title: sub.title, done: i === index ? !sub.done : Boolean(sub.done) }));
      const { data } = await api.put(`/tasks/${task._id}`, { subtasks });
      if (!active.current) return;
      if (!data || data._id !== task._id) throw new Error("Invalid task response");
      applyUpdate(task, data);
    } catch (error) {
      toast.error(taskError(error, "Could not update subtask."));
    } finally { actionLock.current = false; setBusyTask(null); }
  }
  function handleEdit(task) {
    if (actionLock.current) return;
    clearUndo();
    setEditingTask(task);
    setIsModalOpen(true);
  }
  function handleSaved(task) {
    if (!active.current) return;
    if (editingTask) applyUpdate(editingTask, task);
    else {
      setTasks(prev => upsertTask(prev, task));
      toast.success("Task created.");
    }
    closeForm();
  }

  return (
    <div className="st-dashboard">
      <div className={overview ? "st-dashboard-heading" : "st-dashboard-heading st-list-heading"}>
        <div><p className="st-dashboard-date"><FiCalendar size={15} /> {time.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1>{today ? "Today" : board ? "Board" : calendar ? "Calendar" : overdue ? "Overdue" : overview ? `${greeting}, ${firstName}.` : "My tasks"}</h1>
          <p className="st-muted">{today ? "A clear view of what needs your attention now." : board ? "Move work from pending to done." : calendar ? "See what’s due and plan the days ahead." : overdue ? "Open tasks with a due date before today." : overview ? "Here’s what’s on your plate. Let’s make today productive." : "Organize, filter and manage everything on your list."}</p></div>
        <Button variant="primary" aria-label="Create task" disabled={loading || Boolean(loadError) || busyTask !== null} onClick={handleCreate} className="st-create-button"><FiPlus size={20} /> New task</Button>
      </div>
      {overview && <Overview now={time} tasks={tasks} loading={loading} loadError={loadError} />}
      {today && <section className="st-focus-summary" aria-label="Today at a glance">
        <span className="st-focus-icon"><FiSun size={22} aria-hidden="true" /></span>
        <div className="st-focus-copy"><strong>{loading || loadError ? "Your focus" : focusOverdue + focusToday ? "Make room for what matters." : "You’re all caught up."}</strong><span>{loading || loadError ? "Your tasks will appear here." : focusOverdue + focusToday ? "Start with past due work, then move through today." : "There’s nothing due today or past due."}</span></div>
        <div className="st-focus-counts"><span><strong>{loading || loadError ? "—" : focusOverdue}</strong> Past due</span><span><strong>{loading || loadError ? "—" : focusToday}</strong> Due today</span></div>
      </section>}
      <section className="st-task-panel" aria-label={board ? "Task board" : calendar ? "Task calendar" : "Task list"}>
        <header className="st-task-panel-header"><div><h2>{today ? "Focus list" : board || calendar ? "All work" : overdue ? "Past due" : overview ? "Your tasks" : "All tasks"} <span className="st-count">{loading || loadError ? "—" : processedTasks.length}</span></h2>{!overdue && <p className="st-muted">{today ? "Open tasks due today or earlier." : board ? "Drag a card to another column, or use its status menu." : calendar ? "Drag a task to another day, or choose a day to see its tasks." : filters.deadline ? "Showing open tasks only." : "Stay on top of what needs to be done."}</p>}</div>{hasFilters ? <Button className="st-text-link" onClick={resetFilters}>Reset</Button> : (overview || overdue || today || board || calendar) && <Link className="st-text-link" to="/dashboard/tasks">View all <FiArrowRight size={15} /></Link>}</header>
        {!overdue && !today && !board && !calendar && <div className="st-deadlines" role="group" aria-label="Filter by deadline">
          {deadlines.map(([value, label]) => (
            <Button key={value} aria-pressed={filters.deadline === value} onClick={() =>
              setFilters(prev => ({ ...prev, deadline: value, status: value ? "" : prev.status }))}>
              {filters.deadline === value && <Motion.span className="st-deadline-active" layoutId={reduced ? undefined : "deadline"} transition={motionSettings.spring} />}
              <span>{label}</span>
            </Button>
          ))}
        </div>}
        <div className="st-task-toolbar">
          <label className="st-search"><FiSearch size={19} aria-hidden="true" /><input placeholder="Search tasks…" aria-label="Search tasks" value={searchTerm} onChange={event => setSearchTerm(event.target.value)} /></label>
          <Button variant="secondary" className="st-filter-toggle" aria-controls="task-filters" aria-expanded={showFilters}
            onClick={() => setShowFilters(open => !open)}>
            <FiFilter aria-hidden="true" /> Filters{filterCount ? " (" + filterCount + ")" : ""}
          </Button>
          <div id="task-filters" className={`st-filters ${overdue || board ? "st-overdue-filters" : ""} ${showFilters ? "is-open" : ""}`}>
            {!overdue && !today && !board && <label className="st-filter"><span>Status</span><select aria-label="Status" value={filters.deadline ? "Open" : filters.status} onChange={event => setFilters({ ...filters, status: event.target.value === "Open" ? "" : event.target.value, deadline: "" })}><option value="">All statuses</option>{filters.deadline && <option value="Open">Open</option>}<option value="Pending">Pending</option><option value="In Progress">In progress</option><option value="Completed">Completed</option></select></label>}
            <label className="st-filter"><span>Priority</span><select aria-label="Priority" value={filters.priority} onChange={event => handleFilter("priority", event.target.value)}><option value="">All priorities</option><option>High</option><option>Medium</option><option>Low</option></select></label>
            <label className="st-filter"><span>Category</span><select aria-label="Category" value={filters.category || ""} onChange={event => handleFilter("category", event.target.value)}><option value="">All categories</option>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
            {!calendar && <label className="st-filter"><span>Sort</span><select aria-label="Sort" value={sortType} onChange={event => setSortType(event.target.value)}><option value="">Default</option><option value="dateAsc">Earliest due</option><option value="dateDesc">Latest due</option><option value="priority">Priority</option></select></label>}
          </div>
        </div>
        {loading ? <div className="st-task-loading" role="status"><span className="st-sr-only">Loading tasks…</span>{[0, 1, 2].map(n => <div key={n} className="st-skeleton-row"><i /><div><b /><b /></div><b /></div>)}</div> :
          loadError ? <div className="st-empty" role="alert"><FiAlertCircle size={35} /><h3>Couldn’t load tasks</h3><p>{loadError}</p><Button variant="primary" onClick={() => setRetry(n => n + 1)}>Retry</Button></div> :
          <>
            {calendar ? <TaskCalendar tasks={processedTasks} day={calendarDay} onDay={setCalendarDay} filtered={Boolean(searchTerm.trim() || filters.status || filters.priority || filters.category)} now={time}
              busyTask={busyTask} celebration={celebration} highlightText={highlightText} onReschedule={handleReschedule} onStatus={handleStatus} onCreate={handleCreate} onEdit={handleEdit} onDelete={task => { clearUndo(); setDeleteTask(task); }} /> :
              board ? processedTasks.length > 0 && <TaskBoard tasks={processedTasks} filtered={Boolean(searchTerm.trim() || filters.priority || filters.category)} now={time} busyTask={busyTask} celebration={celebration} highlightText={highlightText}
              onMove={(task, status) => handleStatus(task, status, { optimistic: true })} onEdit={handleEdit} onDelete={task => { clearUndo(); setDeleteTask(task); }} /> :
            <div className="st-task-list">
              <AnimatePresence initial={false}>
                {processedTasks.map((task, index) => {
                  const complete = task.status === "Completed";
                  const group = deadlineGroup(task, time);
                  const showGroup = today && (index === 0 || deadlineGroup(processedTasks[index - 1], time) !== group);
                  const busy = busyTask === task._id;
                  const priority = ["Low", "Medium", "High"].includes(task.priority) ? task.priority : "Medium";
                  return (<Fragment key={task._id}>
                    {showGroup && <div className={`st-focus-group st-focus-group-${group}`}><span>{group === "overdue" ? <FiClock /> : <FiSun />}{group === "overdue" ? "Past due" : "Due today"}</span><strong>{processedTasks.filter(item => deadlineGroup(item, time) === group).length}</strong></div>}
                    <Motion.article key={task._id} layout={!reduced} variants={cardVariants}
                      initial={reduced ? false : "initial"} animate="animate" exit={reduced ? undefined : "exit"}
                      transition={motionSettings.spring} className={`st-task-row ${complete ? "is-completed" : ""}`}>
                      <Button aria-pressed={complete} aria-label={complete ? "Reopen task" : "Mark Complete"} title={complete ? "Reopen task" : "Mark complete"}
                        disabled={busyTask !== null} className={`st-check-button ${complete ? "is-checked" : ""}`} onClick={() => handleStatus(task, complete ? "Pending" : "Completed")}>
                        {complete && celebration === task._id && !reduced &&
                          <span aria-hidden="true" className="st-celebrate" />}
                        {busy ? <span className="st-spinner" /> : complete ? <Motion.span initial={reduced ? false : { scale: .5 }} animate={{ scale: 1 }} transition={motionSettings.spring}><FiCheck size={19} strokeWidth={3} /></Motion.span> : <span className="st-check-hint"><FiCheck size={16} /></span>}
                      </Button>
                      <div className="st-task-title"><h3>{highlightText(task.title)}</h3>{task.description && <p>{highlightText(task.description)}</p>}
                        {(task.category || task.tags?.length || task.subtasks?.length || (task.repeat && task.repeat !== "none")) && <div className="st-task-extra">
                          {task.category && <span>{task.category}</span>}
                          {task.repeat && task.repeat !== "none" && <span>Repeats {task.repeat}</span>}
                          {task.tags?.map(tag => <span key={tag}>#{tag}</span>)}
                          {task.subtasks?.length > 0 && <span>{task.subtasks.filter(sub => sub.done).length}/{task.subtasks.length} subtasks</span>}
                        </div>}
                        {task.subtasks?.length > 0 && <div className="st-inline-subtasks">
                          {task.subtasks.map((sub, index) => <label key={sub._id || index}>
                            <input type="checkbox" checked={Boolean(sub.done)} disabled={busyTask !== null}
                              onChange={() => handleSubtask(task, index)} aria-label={`Complete ${sub.title}`} />
                            <span className={sub.done ? "is-done" : ""}>{sub.title}</span>
                          </label>)}
                        </div>}</div>
                      <div className="st-task-meta"><span className={`st-task-date st-date-${group}`}><FiCalendar size={14} /> {group === "today" ? "Due today" : displayDueDate(task.dueDate)}</span>{!overdue && group === "overdue" && <strong className="st-late">Overdue</strong>}<span className={`st-priority st-priority-${priority.toLowerCase()}`}><span />{priority}</span><span className={`st-task-status ${complete ? "is-done" : ""}`}>Status: {statusLabel(task.status)}</span></div>
                      <div className="st-task-actions">
                        <Button variant="ghost" className="st-icon-button" aria-label={`Edit ${task.title}`} title="Edit task" disabled={busyTask !== null} onClick={() => handleEdit(task)}><FiEdit2 size={16} aria-hidden="true" /><span>Edit</span></Button>
                        <Button variant="ghost" className="st-icon-button st-danger-action" aria-label={`Delete ${task.title}`} title="Delete task" disabled={busyTask !== null} onClick={() => { clearUndo(); setDeleteTask(task); }}><FiTrash2 size={16} aria-hidden="true" /><span>Delete</span></Button>
                      </div>
                    </Motion.article></Fragment>
                  );
                })}
              </AnimatePresence>
            </div>}
            {calendar ? null : processedTasks.length === 0 && today && !hasFilters ? <div className="st-empty"><FiCheckCircle size={32} /><h3>All caught up for today</h3><p>Nothing due today or past due. Your other tasks are waiting in My tasks.</p><Link className="st-text-link" to="/dashboard/tasks">View all tasks <FiArrowRight /></Link></div> : processedTasks.length === 0 && overdue && !searchTerm.trim() && !filters.priority ? <div className="st-empty"><FiCheckCircle size={32} /><h3>No overdue tasks</h3><Link className="st-text-link" to="/dashboard/tasks">View all tasks <FiArrowRight /></Link></div> : processedTasks.length === 0 && <div className="st-empty"><span className="st-empty-icon">{tasks.length ? <FiFilter size={29} /> : <FiInbox size={29} />}</span><h3>{tasks.length ? "No matching tasks" : "Your workspace is ready"}</h3><p>{tasks.length ? "No tasks match your filters." : "No tasks yet. Create your first task."}</p>{tasks.length ? <Button variant="secondary" onClick={resetFilters}>Clear filters</Button> : <Button variant="primary" onClick={handleCreate}><FiPlus /> Create your first task</Button>}</div>}
          </>}
      </section>
      <ConfirmDialog open={Boolean(deleteTask)} onOpenChange={open => { if (!open) setDeleteTask(null); }}
        title="Delete task?" description={deleteTask ? `“${deleteTask.title}” will be deleted. You can restore it from the notification for six seconds.` : ""}
        confirmLabel="Delete task" onConfirm={() => handleDelete(deleteTask)} />
      {isModalOpen && !loading && !loadError && <TaskForm key={editingTask?._id || "new"} onClose={closeForm} onSaved={handleSaved} editingTask={editingTask} dueDate={calendar ? calendarDay : ""} />}
    </div>
  );
}
