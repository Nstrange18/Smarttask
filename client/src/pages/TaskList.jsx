import { createElement, useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiEdit2, FiTrash2, FiPlus, FiCheck, FiCheckCircle, FiClock, FiCalendar, FiLayers, FiSearch, FiFilter, FiArrowRight, FiInbox, FiAlertCircle, FiTrendingUp } from "react-icons/fi";
import TaskForm from "./TaskForm.jsx";
import api from "../api/axios.js";
import { toast } from "sonner";
import { AnimatePresence, motion as Motion, useReducedMotion } from "motion/react";
import Button from "../components/ui/button.jsx";
import ConfirmDialog from "../components/ui/alert-dialog.jsx";
import { cardVariants, motionSettings } from "../lib/motion.js";
import { deadlineGroup, displayDueDate, filterTasks, highlightParts, taskError, upsertTask, taskStats } from "../lib/tasks.js";

const deadlines = [["", "All dates"], ["overdue", "Overdue"], ["today", "Today"], ["upcoming", "Upcoming"], ["undated", "No date"]];
const defaults = { status: "", priority: "", deadline: "" };

function Overview({ tasks, loading, loadError, now }) {
  const stats = taskStats(tasks, now);
  const reduced = useReducedMotion();
  const ready = !loading && !loadError;
  const cards = [
    { label: "Total tasks", value: stats.total, hint: "All your tasks", icon: FiLayers, color: "violet" },
    { label: "Completed", value: stats.completed, hint: "Checked off", icon: FiCheckCircle, color: "green" },
    { label: "Pending", value: stats.pending, hint: "Still to do", icon: FiClock, color: "blue" },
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
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState(defaults);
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
  const processedTasks = filterTasks(tasks, searchTerm, overdue ? { ...filters, deadline: "overdue" } : filters, sortType, time);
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
  const hasFilters = Boolean(searchTerm || filters.status || filters.priority || filters.deadline || sortType);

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
  async function handleDelete(id) {
    if (actionLock.current) return;
    clearUndo();
    setCelebration(null);
    actionLock.current = true;
    setBusyTask(id);
    try {
      await api.delete(`/tasks/${id}`);
      setTasks(prev => prev.filter(task => task._id !== id));
      toast.success("Task deleted.");
    } catch (error) {
      throw new Error(taskError(error, "Unable to delete task. Please try again."));
    } finally { actionLock.current = false; setBusyTask(null); }
  }
  async function handleComplete(id, status) {
    if (actionLock.current) return;
    clearUndo();
    setCelebration(null);
    actionLock.current = true;
    setBusyTask(id);
    try {
      const { data } = await api.put(`/tasks/${id}`, { status });
      if (!active.current) return;
      if (!data || data._id !== id || data.status !== status) throw new Error("Invalid task response");
      setTasks(prev => upsertTask(prev, data));
      if (status === "Completed") {
        if (!reduced) setCelebration(id);
        const notice = toast.success("Task completed", {
          description: data.title,
          duration: 6000,
          action: { label: "Undo", onClick: () => {
            if (undo.current === notice) handleComplete(id, "Pending");
          } },
        });
        undo.current = notice;
      } else toast.success("Task reopened.");
    } catch (error) {
      toast.error(taskError(error, "Unable to update task. Please try again."));
    } finally { actionLock.current = false; setBusyTask(null); }
  }
  function handleEdit(task) {
    if (actionLock.current) return;
    clearUndo();
    setEditingTask(task);
    setIsModalOpen(true);
  }
  function handleSaved(task) {
    setTasks(prev => upsertTask(prev, task));
    toast.success(editingTask ? "Task updated." : "Task created.");
    closeForm();
  }

  return (
    <div className="st-dashboard">
      <div className="st-dashboard-heading">
        <div><p className="st-dashboard-date"><FiCalendar size={15} /> {time.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
          <h1>{overdue ? "Overdue" : overview ? `${greeting}, ${firstName}.` : "My tasks"}</h1>
          <p className="st-muted">{overdue ? "Open tasks with a due date before today." : overview ? "Here’s what’s on your plate. Let’s make today productive." : "Organize, filter and manage everything on your list."}</p></div>
        <Button variant="primary" aria-label="Create task" disabled={loading || Boolean(loadError) || busyTask !== null} onClick={handleCreate} className="st-create-button"><FiPlus size={20} /> New task</Button>
      </div>
      {overview && <Overview now={time} tasks={tasks} loading={loading} loadError={loadError} />}
      <section className="st-task-panel" aria-label="Task list">
        <header className="st-task-panel-header"><div><h2>{overdue ? "Past due" : overview ? "Your tasks" : "All tasks"} <span className="st-count">{loading || loadError ? "—" : processedTasks.length}</span></h2>{!overdue && <p className="st-muted">{filters.deadline ? "Showing open tasks only." : "Stay on top of what needs to be done."}</p>}</div>{hasFilters ? <Button className="st-text-link" onClick={resetFilters}>Reset</Button> : (overview || overdue) && <Link className="st-text-link" to="/dashboard/tasks">View all <FiArrowRight size={15} /></Link>}</header>
        {!overdue && <div className="st-deadlines" role="group" aria-label="Filter by deadline">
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
          <div className={overdue ? "st-filters st-overdue-filters" : "st-filters"}>
            {!overdue && <label className="st-filter"><span>Status</span><select aria-label="Status" value={filters.deadline ? "Pending" : filters.status} onChange={event => setFilters({ ...filters, status: event.target.value, deadline: "" })}><option value="">All statuses</option><option value="Pending">Pending</option><option value="Completed">Completed</option></select></label>}
            <label className="st-filter"><span>Priority</span><select aria-label="Priority" value={filters.priority} onChange={event => handleFilter("priority", event.target.value)}><option value="">All priorities</option><option>High</option><option>Medium</option><option>Low</option></select></label>
            <label className="st-filter"><span>Sort</span><select aria-label="Sort" value={sortType} onChange={event => setSortType(event.target.value)}><option value="">Default</option><option value="dateAsc">Earliest due</option><option value="dateDesc">Latest due</option><option value="priority">Priority</option></select></label>
          </div>
        </div>
        {loading ? <div className="st-task-loading" role="status"><span className="st-sr-only">Loading tasks…</span>{[0, 1, 2].map(n => <div key={n} className="st-skeleton-row"><i /><div><b /><b /></div><b /></div>)}</div> :
          loadError ? <div className="st-empty" role="alert"><FiAlertCircle size={35} /><h3>Couldn’t load tasks</h3><p>{loadError}</p><Button variant="primary" onClick={() => setRetry(n => n + 1)}>Retry</Button></div> :
          <>
            <div className="st-task-list">
              <AnimatePresence initial={false}>
                {processedTasks.map(task => {
                  const complete = task.status === "Completed";
                  const group = deadlineGroup(task, time);
                  const busy = busyTask === task._id;
                  const priority = ["Low", "Medium", "High"].includes(task.priority) ? task.priority : "Medium";
                  return (
                    <Motion.article key={task._id} layout={!reduced} variants={cardVariants}
                      initial={reduced ? false : "initial"} animate="animate" exit={reduced ? undefined : "exit"}
                      transition={motionSettings.spring} className={`st-task-row ${complete ? "is-completed" : ""}`}>
                      <Button aria-label={complete ? "Reopen task" : "Mark Complete"} title={complete ? "Reopen task" : "Mark complete"}
                        disabled={busyTask !== null} className={`st-check-button ${complete ? "is-checked" : ""}`} onClick={() => handleComplete(task._id, complete ? "Pending" : "Completed")}>
                        {complete && celebration === task._id && !reduced &&
                          <span aria-hidden="true" className="st-celebrate" />}
                        {busy ? <span className="st-spinner" /> : complete ? <Motion.span initial={reduced ? false : { scale: .5 }} animate={{ scale: 1 }} transition={motionSettings.spring}><FiCheck size={19} strokeWidth={3} /></Motion.span> : <span className="st-check-hint"><FiCheck size={16} /></span>}
                      </Button>
                      <div className="st-task-title"><h3>{highlightText(task.title)}</h3>{task.description && <p>{highlightText(task.description)}</p>}</div>
                      <div className="st-task-meta"><span className={`st-task-date st-date-${group}`}><FiCalendar size={14} /> {group === "today" ? "Due today" : displayDueDate(task.dueDate)}</span>{group === "overdue" && <strong className="st-late">Overdue</strong>}<span className={`st-priority st-priority-${priority.toLowerCase()}`}><span />{priority}</span><span className={`st-task-status ${complete ? "is-done" : ""}`}>Status: {task.status}</span></div>
                      <div className="st-task-actions">
                        <Button variant="ghost" className="st-icon-button" aria-label={`Edit ${task.title}`} title="Edit task" disabled={busyTask !== null} onClick={() => handleEdit(task)}><FiEdit2 size={16} aria-hidden="true" /></Button>
                        <Button variant="ghost" className="st-icon-button st-danger-action" aria-label={`Delete ${task.title}`} title="Delete task" disabled={busyTask !== null} onClick={() => { clearUndo(); setDeleteTask(task); }}><FiTrash2 size={16} aria-hidden="true" /></Button>
                      </div>
                    </Motion.article>
                  );
                })}
              </AnimatePresence>
            </div>
            {processedTasks.length === 0 && overdue && !searchTerm.trim() && !filters.priority ? <div className="st-empty"><FiCheckCircle size={32} /><h3>No overdue tasks</h3><Link className="st-text-link" to="/dashboard/tasks">View all tasks <FiArrowRight /></Link></div> : processedTasks.length === 0 && <div className="st-empty"><span className="st-empty-icon">{tasks.length ? <FiFilter size={29} /> : <FiInbox size={29} />}</span><h3>{tasks.length ? "No matching tasks" : "Your workspace is ready"}</h3><p>{tasks.length ? "No tasks match your filters." : "No tasks yet. Create your first task."}</p>{tasks.length ? <Button variant="secondary" onClick={resetFilters}>Clear filters</Button> : <Button variant="primary" onClick={handleCreate}><FiPlus /> Create your first task</Button>}</div>}
          </>}
      </section>
      <ConfirmDialog open={Boolean(deleteTask)} onOpenChange={open => { if (!open) setDeleteTask(null); }}
        title="Delete task?" description={deleteTask ? `“${deleteTask.title}” will be permanently deleted. This cannot be undone.` : ""}
        confirmLabel="Delete task" onConfirm={() => handleDelete(deleteTask._id)} />
      {isModalOpen && !loading && !loadError && <TaskForm key={editingTask?._id || "new"} onClose={closeForm} onSaved={handleSaved} editingTask={editingTask} />}
    </div>
  );
}
