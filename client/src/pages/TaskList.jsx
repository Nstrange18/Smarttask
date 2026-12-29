import Navbar from "../component/Navbar.jsx";
import { useState, useEffect, useRef } from "react";
import { FiEdit, FiTrash2, FiPlus, FiCheck } from "react-icons/fi";
import TaskForm from "./TaskForm.jsx";
import api from "../api/axios.js";
import { toast } from "sonner";
import { AnimatePresence, motion as Motion, useReducedMotion } from "motion/react";
import Button from "../components/ui/button.jsx";
import ConfirmDialog from "../components/ui/alert-dialog.jsx";
import { cardVariants, motionSettings } from "../lib/motion.js";
import useTheme from "../hooks/useTheme.js";
import { displayDueDate, filterTasks, highlightParts, taskError, upsertTask } from "../lib/tasks.js";

const TaskList = ({ initialCreateOpen = false }) => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [deleteTask, setDeleteTask] = useState(null);
  const reduced = useReducedMotion();
  const [isModalOpen, setIsModalOpen] = useState(initialCreateOpen);
  const [editingTask, setEditingTask] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState({ status: "", priority: "" });
  const [sortType, setSortType] = useState("");
  const [busyTask, setBusyTask] = useState(null);
  const actionLock = useRef(false);

  const { theme } = useTheme();
  const isDark = theme === "dark";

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
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [retry]);

  const processedTasks = filterTasks(tasks, searchTerm, filters, sortType);
  const handleFilter = (type, value) => setFilters(prev => ({ ...prev, [type]: value }));
  const highlightText = value => highlightParts(value, searchTerm).map((part, i) => (
    part.match ? <mark key={i} className="bg-[#cfd2ff]/40 text-[#6b6fff] font-semibold rounded">{part.text}</mark> : part.text
  ));

  async function handleDelete(id) {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusyTask(id);
    try {
      await api.delete(`/tasks/${id}`);
      setTasks(prev => prev.filter(task => task._id !== id));
      toast.success("Task deleted.");
    } catch (error) {
      throw new Error(taskError(error, "Unable to delete task. Please try again."));
    } finally {
      actionLock.current = false;
      setBusyTask(null);
    }
  }

  async function handleComplete(id, status) {
    if (actionLock.current) return;
    actionLock.current = true;
    setBusyTask(id);
    try {
      const { data } = await api.put(`/tasks/${id}`, { status });
      if (!data || data._id !== id) throw new Error("Invalid task response");
      setTasks(prev => upsertTask(prev, data));
      toast.success("Task completed", { description: "Great work! Keep it going." });
    } catch (error) {
      toast.error(taskError(error, "Unable to update task. Please try again."));
    } finally {
      actionLock.current = false;
      setBusyTask(null);
    }
  }

  function handleEdit(task) {
    if (actionLock.current) return;
    setEditingTask(task);
    setIsModalOpen(true);
  }

  function handleSaved(task) {
    setTasks(prev => upsertTask(prev, task));
    toast.success(editingTask ? "Task updated." : "Task created.");
    setIsModalOpen(false);
  }

  return (
    <div>
      {/* MAIN WRAPPER */}
      <div
        className={`w-full min-h-screen flex flex-col items-center pb-10 transition-colors duration-300 
        ${
          isDark
            ? "bg-[#0d0f18]" // soft charcoal blue
            : "bg-[#f1f1f7]"
        }`}
      >
        {/* CARD WRAPPER */}
        <div
          className={`max-w-5xl w-[90%] rounded-xl shadow-md mt-4 pb-12 
          ${isDark ? "bg-[#141726]" : "bg-white"}`}
        >
          <Navbar
            onSearch={setSearchTerm}
            searchTerm={searchTerm}
            onFilter={handleFilter}
            onSort={setSortType}
            filters={filters}
            sortType={sortType}
          />

          {/* Loading, failure and empty are deliberately distinct. */}
          {loading ? (
            <p role="status" className="py-8 text-center">Loading tasks…</p>
          ) : loadError ? (
            <div className="py-8 text-center" role="alert">
              <p>{loadError}</p>
              <Button variant="primary" className="mt-3" onClick={() => setRetry(n => n + 1)}>Retry</Button>
            </div>
          ) : (
            <>
            <AnimatePresence initial={false}>
            {processedTasks.map((task) => (
              <Motion.article
                layout={!reduced}
                variants={cardVariants}
                initial={reduced ? false : "initial"}
                animate="animate"
                exit={reduced ? undefined : "exit"}
                transition={motionSettings.spring}
                key={task._id}
                className={`st-task-card ${task.status === "Completed" ? "st-task-complete" : ""} rounded-xl w-[90%] mx-auto p-5 mt-5 border
                ${
                  isDark
                    ? "bg-[#1b1e2d] border-[#2c3150]"
                    : "bg-white border-[#e2e4ff]"
                }`}
              >
                <div className="flex justify-between items-start">
                  <div className="flex flex-col gap-1 min-w-0">
                    <h3
                      className={`text-[1.25rem] font-semibold break-words ${
                        isDark ? "text-[#b8b9ff]" : "text-accent"
                      }`}
                    >
                      {highlightText(task.title)}
                    </h3>

                    <p
                      className={`italic break-all text-[0.95rem] ${
                        isDark ? "text-gray-300" : "text-gray-700"
                      }`}
                    >
                      {highlightText(task.description)}
                    </p>

                    {/* META */}
                    <div className="text-sm mt-2 space-y-1">
                      <p className={isDark ? "text-gray-400" : "text-gray-500"}>
                        <span className="font-medium text-[#6668a3]">Due:</span>{" "}
                        {displayDueDate(task.dueDate)}
                      </p>

                      <p
                        className={
                          task.status === "Completed"
                            ? "text-green-400 font-medium"
                            : isDark
                            ? "text-[#9fa1ff]"
                            : "text-[#6668a3]"
                        }
                      >
                        <span className="inline-flex items-center gap-1">
                          {task.status === "Completed" && <Motion.span initial={reduced ? false : { scale: 0.65, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={motionSettings.spring}><FiCheck aria-hidden="true" /></Motion.span>}
                          Status: {task.status}
                        </span>
                      </p>

                      <p
                        className={`font-medium ${
                          task.priority === "High"
                            ? "text-red-500"
                            : task.priority === "Medium"
                            ? "text-yellow-500"
                            : "text-green-500"
                        }`}
                      >
                        Priority: {task.priority}
                      </p>
                    </div>

                    {task.status !== "Completed" && (
                      <Button
                        className={`mt-3 px-3 py-1 rounded-lg font-medium transition-all 
                        ${
                          isDark
                            ? "bg-[#4f52d3]/30 text-[#878bff] hover:bg-[#5d60f0]/40"
                            : "bg-brand/20 text-[#5e62ce] hover:bg-brand/40"
                        }`}
                        disabled={busyTask !== null}
                        onClick={() => handleComplete(task._id, "Completed")}
                      >
                        {busyTask === task._id ? "Working…" : "Mark Complete"}
                      </Button>
                    )}
                  </div>

                  {/* ACTIONS */}
                  <div className="flex flex-col gap-3 shrink-0">
                    <Button aria-label={`Edit ${task.title}`} disabled={busyTask !== null} onClick={() => handleEdit(task)} className="p-2 text-blue-500 rounded hover:bg-blue-500/10  transition"><FiEdit aria-hidden="true" /></Button>
                    <Button aria-label={`Delete ${task.title}`} disabled={busyTask !== null} onClick={() => setDeleteTask(task)} className="p-2 text-red-500 rounded hover:bg-red-500/10  transition"><FiTrash2 aria-hidden="true" /></Button>
                  </div>
                </div>
              </Motion.article>
            ))}
            </AnimatePresence>
            {processedTasks.length === 0 && (
              <p className="pt-6 text-center st-muted font-medium">
                {tasks.length ? "No tasks match your filters." : "No tasks yet. Create your first task."}
              </p>
            )}
            </>
          )}

          {/* ADD BUTTON */}
          <Button
            variant="primary"
            className="fixed bottom-8 right-5 sm:right-10 p-4 !rounded-full shadow-lg"
            type="button"
            aria-label="Create task"
            disabled={loading || Boolean(loadError) || busyTask !== null}
            onClick={() => {
              setEditingTask(null);
              setIsModalOpen(true);
            }}
          >
            <FiPlus size={24} />
          </Button>
        </div>

        <ConfirmDialog
          open={Boolean(deleteTask)}
          onOpenChange={open => { if (!open) setDeleteTask(null); }}
          title="Delete task?"
          description={deleteTask ? `“${deleteTask.title}” will be permanently deleted. This cannot be undone.` : ""}
          confirmLabel="Delete task"
          onConfirm={() => handleDelete(deleteTask._id)}
        />

        {/* MODAL */}
        {isModalOpen && !loading && !loadError && (
          <TaskForm
            key={editingTask?._id || "new"}
            onClose={() => setIsModalOpen(false)}
            onSaved={handleSaved}
            editingTask={editingTask}
          />
        )}
      </div>
    </div>
  );
};

export default TaskList;
