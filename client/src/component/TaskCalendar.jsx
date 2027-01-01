import { useEffect, useRef, useState } from "react";
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from "@dnd-kit/core";
import { motion as Motion, useReducedMotion } from "motion/react";
import { FiCheck, FiCheckSquare, FiChevronLeft, FiChevronRight, FiEdit2, FiMove, FiPlus, FiRepeat, FiTrash2 } from "react-icons/fi";
import Button from "../components/ui/button.jsx";
import { firstWeekday, formatDay, monthWeeks, shiftDay, shiftMonth, tasksByDay, weekOffset } from "../lib/calendar.js";
import { cardVariants, motionSettings } from "../lib/motion.js";
import { dateKey, deadlineGroup, statusLabel, taskDay } from "../lib/tasks.js";

const visibleChips = 3;
const instructions = { draggable: "Press space or enter to pick up a task. Use the arrow keys to choose a day, space or enter to drop it, and escape to cancel." };
const fullDate = { weekday: "long", month: "long", day: "numeric", year: "numeric" };
const priorityOf = task => ["Low", "Medium", "High"].includes(task.priority) ? task.priority.toLowerCase() : "medium";
const dayId = day => `calendar-day-${day}`;

// A keyboard drag has no pointer, so the day under the task's top left corner wins.
function findDay(args) {
  if (args.pointerCoordinates) return pointerWithin(args);
  const { left, top } = args.collisionRect;
  return args.droppableContainers.filter(({ id }) => {
    const rect = args.droppableRects.get(id);
    return rect && left >= rect.left && left < rect.right && top >= rect.top && top < rect.bottom;
  }).map(({ id }) => ({ id }));
}

// Carry the small label beside the pointer, wherever on the row it was picked up.
function followPointer({ activatorEvent, activeNodeRect, transform }) {
  const point = activatorEvent?.touches?.[0] ?? activatorEvent;
  if (!activeNodeRect || !Number.isFinite(point?.clientX)) return transform;
  return { ...transform, x: transform.x + point.clientX - activeNodeRect.left - 18, y: transform.y + point.clientY - activeNodeRect.top - 16 };
}

const stopDrag = { onMouseDown: event => event.stopPropagation(), onTouchStart: event => event.stopPropagation() };

function DayChip({ task, now, locked, highlightText, onEdit }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: `chip:${task._id}`, data: { task }, disabled: locked });
  // Keyboard users reach the same task, with every action, in the day's list.
  return (
    <button type="button" ref={setNodeRef} {...listeners} tabIndex={-1} disabled={locked} title={task.title}
      onClick={event => { event.stopPropagation(); onEdit(task); }}
      className={`st-calendar-chip st-priority-${priorityOf(task)} ${task.status === "Completed" ? "is-completed" : ""} ${deadlineGroup(task, now) === "overdue" ? "is-overdue" : ""} ${isDragging ? "is-dragging" : ""}`}>
      <span className="st-calendar-dot" aria-hidden="true" /><span>{highlightText(task.title)}</span>
    </button>
  );
}

function DayCell({ day, month, today, selected, tasks, now, onSelect, ...chip }) {
  const { setNodeRef, isOver } = useDroppable({ id: day });
  const overdue = tasks.filter(task => deadlineGroup(task, now) === "overdue").length;
  const label = [formatDay(day, fullDate), tasks.length ? `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}` : "no tasks", overdue && `${overdue} overdue`].filter(Boolean).join(", ");
  return (
    <div role="gridcell" ref={setNodeRef} aria-selected={selected} onClick={() => onSelect(day)}
      className={`st-calendar-day ${day.startsWith(month) ? "" : "is-outside"} ${day === today ? "is-today" : ""} ${selected ? "is-selected" : ""} ${isOver ? "is-over" : ""}`}>
      <button type="button" id={dayId(day)} className="st-calendar-number" tabIndex={selected ? 0 : -1} aria-label={label} aria-current={day === today ? "date" : undefined}>{Number(day.slice(8))}</button>
      <div className="st-calendar-chips">
        {tasks.slice(0, visibleChips).map(task => <DayChip key={task._id} task={task} now={now} {...chip} />)}
        {tasks.length > visibleChips && <span className="st-calendar-more">+{tasks.length - visibleChips} more</span>}
      </div>
      <div className="st-calendar-dots" aria-hidden="true">
        {tasks.slice(0, visibleChips).map(task => <i key={task._id} className={`st-calendar-dot st-priority-${priorityOf(task)} ${task.status === "Completed" ? "is-completed" : ""}`} />)}
        {tasks.length > visibleChips && <b>+</b>}
      </div>
    </div>
  );
}

function AgendaItem({ task, now, locked, busy, celebrate, highlightText, onStatus, onEdit, onDelete }) {
  const reduced = useReducedMotion();
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, isDragging } = useDraggable({
    id: `row:${task._id}`, data: { task }, disabled: locked, attributes: { roleDescription: "draggable task" },
  });
  const complete = task.status === "Completed";
  const priority = priorityOf(task);
  return (
    <li ref={setNodeRef} {...listeners} className={`st-agenda-item ${isDragging ? "is-dragging" : ""}`}>
      <Motion.article variants={cardVariants} initial={reduced ? false : "initial"} animate="animate" transition={motionSettings.spring}
        aria-busy={busy} className={`st-agenda-card ${complete ? "is-completed" : ""}`}>
        <div {...stopDrag}>
          <Button aria-pressed={complete} aria-label={`${complete ? "Reopen" : "Complete"} ${task.title}`} title={complete ? "Reopen task" : "Mark complete"} disabled={locked}
            className={`st-check-button ${complete ? "is-checked" : ""}`} onClick={() => onStatus(task, complete ? "Pending" : "Completed")}>
            {complete && celebrate && <span aria-hidden="true" className="st-celebrate" />}
            {busy ? <span className="st-spinner" /> : complete ? <FiCheck size={18} strokeWidth={3} /> : <span className="st-check-hint"><FiCheck size={16} /></span>}
          </Button>
        </div>
        <div className="st-task-title"><h4>{highlightText(task.title)}</h4>
          <div className="st-board-facts">
            <span className={`st-priority st-priority-${priority}`}><span />{priority[0].toUpperCase() + priority.slice(1)}</span>
            {deadlineGroup(task, now) === "overdue" && <strong className="st-late">Overdue</strong>}
            {task.status === "In Progress" && <span className="st-task-date">{statusLabel(task.status)}</span>}
            {task.category && <span className="st-task-date">{highlightText(task.category)}</span>}
            {task.subtasks?.length > 0 && <span className="st-task-date"><FiCheckSquare size={13} aria-hidden="true" /> {task.subtasks.filter(sub => sub.done).length}/{task.subtasks.length}<span className="st-sr-only"> subtasks</span></span>}
            {task.repeat && task.repeat !== "none" && <span className="st-task-date"><FiRepeat size={12} aria-hidden="true" /> Repeats {task.repeat}</span>}
          </div>
        </div>
        <div className="st-agenda-actions">
          <button type="button" ref={setActivatorNodeRef} {...attributes} className="st-board-handle" aria-label={`Move ${task.title}`} title="Drag to a day"><FiMove size={15} aria-hidden="true" /></button>
          <span {...stopDrag}>
            <Button variant="ghost" className="st-icon-button" aria-label={`Edit ${task.title}`} title="Edit task" disabled={locked} onClick={() => onEdit(task)}><FiEdit2 size={15} aria-hidden="true" /></Button>
            <Button variant="ghost" className="st-icon-button st-danger-action" aria-label={`Delete ${task.title}`} title="Delete task" disabled={locked} onClick={() => onDelete(task)}><FiTrash2 size={15} aria-hidden="true" /></Button>
          </span>
        </div>
      </Motion.article>
    </li>
  );
}

export default function TaskCalendar({ tasks, day, onDay, filtered, now, busyTask, celebration, highlightText, onReschedule, onStatus, onCreate, onEdit, onDelete }) {
  const reduced = useReducedMotion();
  const [dragged, setDragged] = useState(null);
  const [weekStart] = useState(() => firstWeekday());
  const [direction, setDirection] = useState(0);
  const focusDay = useRef(false);
  const restoreFocus = useRef(false);
  const today = dateKey(now);
  const month = day.slice(0, 7);
  const weeks = monthWeeks(day, weekStart);
  const byDay = tasksByDay(tasks);
  const agenda = byDay.get(day) || [];
  const undated = (byDay.get("") || []).filter(task => task.status !== "Completed");
  const locked = busyTask !== null;

  // Arrow keys can leave the month, and that day only exists after the next render.
  useEffect(() => {
    if (focusDay.current) document.getElementById(dayId(day))?.focus();
    focusDay.current = false;
  }, [day]);
  // A moved task leaves the list, so a keyboard user continues from the selected day.
  useEffect(() => {
    if (busyTask !== null || !restoreFocus.current) return;
    if (document.activeElement === document.body) document.getElementById(dayId(day))?.focus();
    restoreFocus.current = false;
  }, [busyTask, day]);

  function select(next) {
    if (next === day) return;
    setDirection(Math.sign(next.slice(0, 7).localeCompare(month)));
    onDay(next);
  }
  function openMonth(amount) {
    const next = `${shiftMonth(day, amount).slice(0, 7)}-01`;
    select(today.startsWith(next.slice(0, 7)) ? today : next);
  }
  function handleKeys(event) {
    if (!event.target.classList.contains("st-calendar-number")) return;
    const offset = weekOffset(day, weekStart);
    const next = {
      ArrowLeft: () => shiftDay(day, -1), ArrowRight: () => shiftDay(day, 1),
      ArrowUp: () => shiftDay(day, -7), ArrowDown: () => shiftDay(day, 7),
      Home: () => shiftDay(day, -offset), End: () => shiftDay(day, 6 - offset),
      PageUp: () => shiftMonth(day, -1), PageDown: () => shiftMonth(day, 1),
    }[event.key]?.();
    if (!next) return;
    event.preventDefault();
    focusDay.current = next !== day;
    select(next);
  }

  // While dragging by keyboard, arrows jump between days. The first press lands on the task's own day when it is visible.
  function dayCoordinates(event, { context: { active, over, droppableRects } }) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.code];
    if (!step) return undefined;
    event.preventDefault();
    const own = taskDay(active?.data.current?.task);
    const target = over ? shiftDay(over.id, step) : droppableRects.has(own) ? own : day;
    const rect = droppableRects.get(target);
    return rect ? { x: rect.left + 4, y: rect.top + 4 } : undefined;
  }
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: dayCoordinates }),
  );
  const title = active => active.data.current?.task.title || "task";
  const announcements = {
    onDragStart: ({ active }) => `Picked up ${title(active)}.`,
    onDragOver: ({ active, over }) => over ? `${title(active)} is over ${formatDay(over.id, fullDate)}.` : `${title(active)} is not over a day.`,
    onDragEnd: ({ active, over }) => over ? `${title(active)} was dropped on ${formatDay(over.id, fullDate)}.` : `${title(active)} was not moved.`,
    onDragCancel: ({ active }) => `Move cancelled. ${title(active)} was not moved.`,
  };
  function handleDragEnd({ active, over, activatorEvent }) {
    setDragged(null);
    const task = active.data.current?.task;
    if (!task || !over || over.id === taskDay(task)) return;
    restoreFocus.current = activatorEvent instanceof KeyboardEvent;
    onReschedule(task, over.id);
  }

  const rows = list => <ul>{list.map(task => <AgendaItem key={task._id} task={task} now={now} locked={locked} busy={busyTask === task._id}
    celebrate={celebration === task._id && !reduced} highlightText={highlightText} onStatus={onStatus} onEdit={onEdit} onDelete={onDelete} />)}</ul>;
  return (
    <DndContext sensors={sensors} collisionDetection={findDay} accessibility={{ announcements, screenReaderInstructions: instructions }}
      onDragStart={({ active }) => setDragged(active.data.current?.task)} onDragEnd={handleDragEnd} onDragCancel={() => setDragged(null)}>
      <div className="st-calendar">
        <div className="st-calendar-layout">
          <section className="st-calendar-main" aria-label="Month">
            <header className="st-calendar-bar">
              <h3 aria-live="polite">{formatDay(day, { month: "long", year: "numeric" })}</h3>
              <Button variant="secondary" disabled={day === today} onClick={() => select(today)}>Today</Button>
              <Button variant="secondary" className="st-icon-button" aria-label="Previous month" title="Previous month" onClick={() => openMonth(-1)}><FiChevronLeft size={18} aria-hidden="true" /></Button>
              <Button variant="secondary" className="st-icon-button" aria-label="Next month" title="Next month" onClick={() => openMonth(1)}><FiChevronRight size={18} aria-hidden="true" /></Button>
            </header>
            <div role="grid" aria-label={formatDay(day, { month: "long", year: "numeric" })} className={`st-calendar-grid ${dragged ? "is-dragging" : ""}`} onKeyDown={handleKeys}>
              <div role="row" className="st-calendar-week st-calendar-weekdays">
                {weeks[0].map(date => <span role="columnheader" key={date} aria-label={formatDay(date, { weekday: "long" })}>{formatDay(date, { weekday: "short" })}</span>)}
              </div>
              <Motion.div key={month} role="rowgroup" initial={reduced || !direction ? false : { opacity: 0, x: direction * 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: motionSettings.settle, ease: motionSettings.ease }}>
                {weeks.map(week => <div role="row" className="st-calendar-week" key={week[0]}>
                  {week.map(date => <DayCell key={date} day={date} month={month} today={today} selected={date === day} tasks={byDay.get(date) || []}
                    now={now} locked={locked} highlightText={highlightText} onSelect={select} onEdit={onEdit} />)}
                </div>)}
              </Motion.div>
            </div>
          </section>
          <div className="st-calendar-side">
            <section className="st-agenda" aria-labelledby="calendar-agenda">
              <header><h3 id="calendar-agenda">{formatDay(day, { weekday: "long", month: "long", day: "numeric" })}</h3><span className="st-count">{agenda.length}</span>
                <Button variant="ghost" className="st-icon-button" aria-label={`Add task on ${formatDay(day, fullDate)}`} title="Add a task on this day" disabled={locked} onClick={() => onCreate()}><FiPlus size={18} aria-hidden="true" /></Button></header>
              {agenda.length ? rows(agenda) : <p className="st-board-empty">{filtered ? "No matching tasks" : "Nothing due this day"}</p>}
            </section>
            {undated.length > 0 && <section className="st-agenda" aria-labelledby="calendar-undated">
              <header><h3 id="calendar-undated">No date</h3><span className="st-count">{undated.length}</span></header>
              <p className="st-muted">Drag onto a day to schedule.</p>
              {rows(undated)}
            </section>}
          </div>
        </div>
      </div>
      <DragOverlay modifiers={[followPointer]} dropAnimation={null}>
        {dragged && <div aria-hidden="true" className={`st-calendar-chip is-lifted st-priority-${priorityOf(dragged)}`}><span className="st-calendar-dot" /><span>{dragged.title}</span></div>}
      </DragOverlay>
    </DndContext>
  );
}
