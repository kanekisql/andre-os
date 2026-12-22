import { Button } from "@/components/ui/Button";
import type { Task } from "@/features/tasks/types";

interface OverdueTasksPanelProps {
  tasks: Task[];
  onComplete: (task: Task) => void;
  onToday: (task: Task) => void;
  busyTaskId: string | null;
}

export function OverdueTasksPanel({ tasks, onComplete, onToday, busyTaskId }: OverdueTasksPanelProps) {
  return (
    <section className="grid gap-2 rounded-card border border-danger/20 bg-danger/5 p-4" aria-labelledby="calendar-overdue-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="calendar-overdue-heading" className="text-sm font-semibold text-ink">Atrasadas</h2>
        <p role="status" aria-live="polite" aria-label={`Atrasadas: ${tasks.length} tareas`} className="text-xs text-muted">{tasks.length} {tasks.length === 1 ? "tarea" : "tareas"}</p>
      </div>
      {tasks.length ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {tasks.map(task => (
            <li key={task.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2">
              <span className="min-w-0 truncate text-sm text-ink">{task.title}<span className="ml-2 text-xs text-muted">{task.due_date}</span></span>
              <span className="flex gap-1">
                <Button variant="ghost" size="sm" className="motion-reduce:transition-none" disabled={busyTaskId === task.id} onClick={() => onComplete(task)}>Completar<span className="sr-only"> {task.title}</span></Button>
                <Button variant="secondary" size="sm" className="motion-reduce:transition-none" disabled={busyTaskId === task.id} onClick={() => onToday(task)}>Pasar a hoy<span className="sr-only"> {task.title}</span></Button>
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">No tienes tareas atrasadas.</p>}
    </section>
  );
}
