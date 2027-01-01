import { createElement, useEffect, useRef, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { motion as Motion, useReducedMotion } from "motion/react";
import { FiCalendar, FiCheckCircle, FiCheckSquare, FiCircle, FiEdit2, FiLoader, FiMove, FiRepeat, FiTrash2 } from "react-icons/fi";
import Button from "../components/ui/button.jsx";
import { cardVariants, motionSettings } from "../lib/motion.js";
import { boardColumns, deadlineGroup, displayDueDate, statusLabel, taskStatuses } from "../lib/tasks.js";

const icons = { Pending: FiCircle, "In Progress": FiLoader, Completed: FiCheckCircle };
const instructions = { draggable: "Press space or enter to pick up a task. Use the left and right arrow keys to choose a column, space or enter to drop it, and escape to cancel." };

// Keyboard dragging has no pointer, so fall back to the card's own position.
const findColumn = args => args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);

// Arrow keys jump a whole column instead of nudging the card by a few pixels.
function columnCoordinates(event, { currentCoordinates, context: { active, over, droppableRects } }) {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.code];
  if (!step) return undefined;
  event.preventDefault();
  const current = taskStatuses.indexOf(over?.id ?? active?.data.current?.status);
  const rect = droppableRects.get(taskStatuses[current + step]);
  return rect ? { x: rect.left + 10, y: currentCoordinates.y } : undefined;
}

// Controls inside a card must not start a drag.
const stopDrag = { onMouseDown: event => event.stopPropagation(), onTouchStart: event => event.stopPropagation() };

function CardBody({ task, now, highlightText, handle, children }) {
  const group = deadlineGroup(task, now);
  const priority = ["Low", "Medium", "High"].includes(task.priority) ? task.priority : "Medium";
  const done = task.subtasks?.filter(sub => sub.done).length;
  const repeats = task.repeat && task.repeat !== "none";
  return <>
    <div className="st-board-card-top">
      <span className={`st-priority st-priority-${priority.toLowerCase()}`}><span />{priority}</span>
      {handle}
    </div>
    <div className="st-task-title"><h3>{highlightText(task.title)}</h3>{task.description && <p>{highlightText(task.description)}</p>}</div>
    {(task.category || task.tags?.length > 0) && <div className="st-task-extra">
      {task.category && <span>{highlightText(task.category)}</span>}
      {task.tags?.map(tag => <span key={tag}>#{highlightText(tag)}</span>)}
    </div>}
    <div className="st-board-facts">
      <span className={`st-task-date st-date-${group}`}><FiCalendar size={14} aria-hidden="true" /> {group === "today" ? "Due today" : displayDueDate(task.dueDate)}</span>
      {group === "overdue" && <strong className="st-late">Overdue</strong>}
      {task.subtasks?.length > 0 && <span className="st-task-date"><FiCheckSquare size={14} aria-hidden="true" /> {done}/{task.subtasks.length} subtasks</span>}
      {repeats && <span className="st-task-date"><FiRepeat size={13} aria-hidden="true" /> Repeats {task.repeat}</span>}
    </div>
    {children}
  </>;
}

function BoardCard({ task, locked, busy, celebrate, onMove, onEdit, onDelete, ...body }) {
  const reduced = useReducedMotion();
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: task._id, data: { title: task.title, status: task.status }, disabled: locked, attributes: { roleDescription: "draggable task" },
  });
  // The drag library measures and fades the outer element; Motion animates the inner one.
  return (
    <li ref={setNodeRef} {...listeners} className={`st-board-item ${isDragging ? "is-dragging" : ""}`}>
      <Motion.article layout={reduced ? false : "position"} variants={cardVariants} initial={reduced ? false : "initial"} animate="animate"
        transition={motionSettings.spring} aria-busy={busy} className={`st-board-card ${task.status === "Completed" ? "is-completed" : ""}`}>
        {celebrate && <span aria-hidden="true" className="st-celebrate" />}
        <CardBody task={task} {...body} handle={
          <button type="button" ref={setActivatorNodeRef} {...attributes} className="st-board-handle" aria-label={`Move ${task.title}`} title="Drag to move">
            {busy ? <span className="st-spinner" /> : <FiMove size={15} aria-hidden="true" />}
          </button>
        }>
          <div className="st-board-actions" {...stopDrag}>
            <select id={`board-status-${task._id}`} aria-label={`Status of ${task.title}`} disabled={locked} value={taskStatuses.includes(task.status) ? task.status : "Pending"} onChange={event => onMove(task, event.target.value)}>
              {taskStatuses.map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}
            </select>
            <Button variant="ghost" className="st-icon-button" aria-label={`Edit ${task.title}`} title="Edit task" disabled={locked} onClick={() => onEdit(task)}><FiEdit2 size={16} aria-hidden="true" /></Button>
            <Button variant="ghost" className="st-icon-button st-danger-action" aria-label={`Delete ${task.title}`} title="Delete task" disabled={locked} onClick={() => onDelete(task)}><FiTrash2 size={16} aria-hidden="true" /></Button>
          </div>
        </CardBody>
      </Motion.article>
    </li>
  );
}

function BoardColumn({ status, count, filtered, children }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const headingId = `board-${status.toLowerCase().replace(" ", "-")}`;
  return (
    <section ref={setNodeRef} aria-labelledby={headingId} className={`st-board-column ${isOver ? "is-over" : ""}`}>
      <header className={`st-board-heading st-board-${status.toLowerCase().replace(" ", "-")}`}>
        {createElement(icons[status], { size: 16, "aria-hidden": true })}<h3 id={headingId}>{statusLabel(status)}</h3><span className="st-count">{count}</span>
      </header>
      {count ? <ul>{children}</ul> : <p className="st-board-empty">{filtered ? "No matching tasks" : "Drop a task here"}</p>}
    </section>
  );
}

export default function TaskBoard({ tasks, filtered, now, busyTask, celebration, highlightText, onMove, onEdit, onDelete }) {
  const reduced = useReducedMotion();
  const [dragged, setDragged] = useState(null);
  const refocus = useRef(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnCoordinates }),
  );
  // Changing columns remounts the card, so hand focus back to its status menu.
  useEffect(() => {
    if (busyTask !== null || !refocus.current) return;
    if (document.activeElement === document.body) document.getElementById(`board-status-${refocus.current}`)?.focus();
    refocus.current = null;
  }, [busyTask]);

  const locked = busyTask !== null;
  const dragTask = dragged && tasks.find(task => task._id === dragged);
  const title = active => active.data.current?.title || "task";
  const announcements = {
    onDragStart: ({ active }) => `Picked up ${title(active)}.`,
    onDragOver: ({ active, over }) => over ? `${title(active)} is over ${statusLabel(over.id)}.` : `${title(active)} is not over a column.`,
    onDragEnd: ({ active, over }) => over ? `${title(active)} was dropped in ${statusLabel(over.id)}.` : `${title(active)} was not moved.`,
    onDragCancel: ({ active }) => `Move cancelled. ${title(active)} was not moved.`,
  };
  function handleDragEnd({ active, over }) {
    setDragged(null);
    const task = tasks.find(item => item._id === active.id);
    if (task && over && over.id !== task.status) onMove(task, over.id);
  }
  function handleSelect(task, status) {
    refocus.current = task._id;
    onMove(task, status);
  }
  return (
    <DndContext sensors={sensors} collisionDetection={findColumn} accessibility={{ announcements, screenReaderInstructions: instructions }}
      onDragStart={({ active }) => setDragged(active.id)} onDragEnd={handleDragEnd} onDragCancel={() => setDragged(null)}>
      <Motion.div layoutScroll className={`st-board ${dragged ? "is-dragging" : ""}`}>
        {boardColumns(tasks).map(column => (
          <BoardColumn key={column.status} status={column.status} count={column.tasks.length} filtered={filtered}>
            {column.tasks.map(task => <BoardCard key={task._id} task={task} now={now} highlightText={highlightText} locked={locked} busy={busyTask === task._id}
              celebrate={celebration === task._id && !reduced} onMove={handleSelect} onEdit={onEdit} onDelete={onDelete} />)}
          </BoardColumn>
        ))}
      </Motion.div>
      <DragOverlay dropAnimation={reduced ? null : { duration: 240, easing: "cubic-bezier(.22,1,.36,1)" }}>
        {dragTask && <article className="st-board-card is-lifted" aria-hidden="true"><CardBody task={dragTask} now={now} highlightText={highlightText} /></article>}
      </DragOverlay>
    </DndContext>
  );
}
