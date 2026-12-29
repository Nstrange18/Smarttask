import { useEffect, useId, useRef, useState } from "react";
import api from "../api/axios.js";
import Button from "../components/ui/button.jsx";
import useTheme from "../hooks/useTheme.js";
import { initialTaskForm, taskError, taskPayload } from "../lib/tasks.js";

export default function TaskForm({ onClose, onSaved, editingTask }) {
  const [formData, setFormData] = useState(() => initialTaskForm(editingTask));
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const submitting = useRef(false);
  const dialogRef = useRef(null);
  const titleId = useId();
  const { theme } = useTheme();
  const isDark = theme === "dark";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current) return;
    let payload;
    try {
      payload = taskPayload(formData);
    } catch (validationError) {
      setError(validationError.message);
      return;
    }
    submitting.current = true;
    setIsLoading(true);
    setError("");
    try {
      const { data } = editingTask
        ? await api.put(`/tasks/${editingTask._id}`, payload)
        : await api.post("/tasks", payload);
      if (!data || typeof data._id !== "string" || (editingTask && data._id !== editingTask._id)) {
        throw new Error("Invalid task response");
      }
      onSaved(data);
    } catch (requestError) {
      setError(taskError(requestError, "Unable to save task. Please try again."));
    } finally {
      submitting.current = false;
      setIsLoading(false);
    }
  }

  function close() {
    if (!submitting.current) onClose();
  }
  const inputClass = `w-full rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand transition border ${isDark ? "bg-[#171822] border-[#343648] text-gray-100 placeholder-gray-400" : "bg-white border-[#d6d7f5] text-gray-800 placeholder-gray-400"}`;

  return (
    <dialog ref={dialogRef} aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); close(); }}
      className={`m-auto max-h-[90dvh] w-[90%] max-w-md overflow-y-auto rounded-2xl border p-0 shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-sm ${isDark ? "bg-[#11121a] border-[#292a36] text-gray-100" : "bg-white border-[#e1e2f1] text-gray-900"}`}>
      <form onSubmit={handleSubmit} className="p-6 sm:p-7 animate-fadeIn">
        <h2 id={titleId} className={`text-xl font-semibold mb-5 ${isDark ? "text-gray-50" : "text-[#6668a3]"}`}>
          {editingTask ? "Edit Task" : "Add New Task"}
        </h2>
        <fieldset disabled={isLoading} className="space-y-4 min-w-0">
          <label className="block space-y-1 text-sm">
            <span>Task title</span>
            <input name="title" value={formData.title} onChange={handleChange} className={inputClass} required autoFocus />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Description</span>
            <textarea name="description" value={formData.description} onChange={handleChange} rows={4} className={inputClass + " resize-y"} />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Due date</span>
            <input type="date" name="dueDate" value={formData.dueDate} onChange={handleChange} className={inputClass} />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-sm">
              <span>Status</span>
              <select name="status" value={formData.status} onChange={handleChange} className={inputClass}>
                <option>Pending</option><option>Completed</option>
              </select>
            </label>
            <label className="block space-y-1 text-sm">
              <span>Priority</span>
              <select name="priority" value={formData.priority} onChange={handleChange} className={inputClass}>
                <option>Low</option><option>Medium</option><option>High</option>
              </select>
            </label>
          </div>
        </fieldset>
        {error && <p role="alert" className="mt-4 rounded-lg bg-red-100 p-3 text-sm text-red-800">{error}</p>}
        <div className="flex justify-end gap-3 mt-6">
          <Button type="button" onClick={close} disabled={isLoading} className={`px-4 py-2 text-sm font-medium rounded-lg border transition  ${isDark ? "bg-[#1f202b] text-gray-200 border-[#3b3d52]" : "bg-gray-100 text-gray-700 border-gray-300"}`}>Cancel</Button>
          <Button type="submit" disabled={isLoading} className="px-4 py-2 text-sm font-semibold rounded-lg text-white bg-brand-dark hover:bg-brand shadow-sm transition  disabled:opacity-60">
            {isLoading ? "Saving…" : "Save Task"}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
