import { useState } from "react";
import { Plus, Rows3 } from "lucide-react";
import { Button, Card, EmptyState, FormError, Spinner } from "@/components/ui";
import { TASK_STATUSES, TASK_STATUS_LABELS, TASKS_LIST_LIMIT } from "@/features/tasks/constants";
import { TaskCard } from "@/features/tasks/components/TaskCard";
import { TaskForm } from "@/features/tasks/components/TaskForm";
import { useCreateTask } from "@/features/tasks/hooks/useCreateTask";
import { useDeleteTask } from "@/features/tasks/hooks/useDeleteTask";
import { useMoveTask } from "@/features/tasks/hooks/useMoveTask";
import { useTasks } from "@/features/tasks/hooks/useTasks";
import { useUpdateTask } from "@/features/tasks/hooks/useUpdateTask";
import { groupByStatus, positionBetween } from "@/features/tasks/lib/taskPosition";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import { AppError } from "@/lib/errors/AppError";
import type { Task, TaskStatus } from "@/features/tasks/types";

interface TaskBoardProps {
  workspaceId: string;
  timezone: string;
}

export function TaskLimitNotice({ count }: { count: number }) {
  if (count < TASKS_LIST_LIMIT) return null;
  return <p className="text-xs text-muted" role="status">Mostrando las primeras {TASKS_LIST_LIMIT} tareas.</p>;
}

function errorMessage(error: unknown): string {
  return error instanceof AppError ? error.message : mapSupabaseError(error).message;
}

export function TaskBoard({ workspaceId, timezone }: TaskBoardProps) {
  const query = useTasks(workspaceId);
  const create = useCreateTask(workspaceId);
  const update = useUpdateTask(workspaceId);
  const remove = useDeleteTask(workspaceId);
  const move = useMoveTask(workspaceId);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  if (query.isPending) return <Spinner label="Cargando tus tareas" />;
  if (query.isError && !query.data) {
    return (
      <div className="grid gap-3">
        <FormError>{errorMessage(query.error)}</FormError>
        <Button variant="secondary" onClick={() => void query.refetch()}>Reintentar</Button>
      </div>
    );
  }

  const tasks = query.data ?? [];
  const groups = groupByStatus(tasks);
  const mutationError = create.isError ? create.error
    : update.isError ? update.error
      : remove.isError ? remove.error
        : move.isError ? move.error
          : null;

  async function saveCreate(input: Parameters<typeof create.mutateAsync>[0]) {
    await create.mutateAsync(input);
    setCreating(false);
  }

  async function saveUpdate(input: Parameters<typeof update.mutateAsync>[0]) {
    await update.mutateAsync(input);
    setEditingId(null);
  }

  function moveTo(task: Task, status: TaskStatus) {
    const lastPosition = groups[status].reduce<number | null>((last, item) => last === null ? item.position : Math.max(last, item.position), null);
    const position = positionBetween(lastPosition, null);
    void move.mutateAsync({ id: task.id, status, position }).catch(() => undefined);
  }

  function resetMutationErrors() {
    create.reset();
    update.reset();
    remove.reset();
    move.reset();
  }

  return (
    <section className="grid gap-4" aria-label="Tablero de tareas">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-ink">Tablero</h2>
        <Button onClick={() => { setEditingId(null); setCreating(true); }}>
          <Plus size={16} aria-hidden="true" />
          Nueva tarea
        </Button>
      </div>

      {mutationError && (
        <div className="grid gap-2" role="alert">
          <FormError>{errorMessage(mutationError)}</FormError>
          <Button type="button" variant="secondary" onClick={resetMutationErrors}>Cerrar</Button>
        </div>
      )}
      {query.isError && query.data && (
        <div className="grid gap-2" role="alert">
          <FormError>{errorMessage(query.error)}</FormError>
          <Button type="button" variant="secondary" onClick={() => void query.refetch()}>Reintentar</Button>
        </div>
      )}

      {creating && (
        <Card aria-label="Nueva tarea">
          <h3 className="mb-4 text-base font-semibold text-ink">Nueva tarea</h3>
          <TaskForm
            mode="create"
            workspaceId={workspaceId}
            onSave={saveCreate}
            onCancel={() => setCreating(false)}
          />
        </Card>
      )}

      {tasks.length === 0 ? (
        <Card>
          <EmptyState
            icon={Rows3}
            title="Aún no tienes tareas"
            description="Crea una tarea para empezar a organizar tu trabajo. En una fase posterior también podrás convertir ideas de la Bandeja."
          />
        </Card>
      ) : (
        <>
          <TaskLimitNotice count={tasks.length} />
          <div className="grid gap-4 md:grid-cols-3">
            {TASK_STATUSES.map(status => {
              const columnTasks = groups[status];
              const headingId = `tasks-column-${status}`;
              return (
                <section key={status} aria-labelledby={headingId} className="min-w-0 rounded-2xl border border-line bg-surface-2/50 p-3 sm:p-4">
                  <header className="mb-3 flex items-center justify-between gap-2">
                    <h3 id={headingId} className="text-sm font-semibold text-ink">{TASK_STATUS_LABELS[status]}</h3>
                    <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs text-muted" aria-label={`${columnTasks.length} tareas`}>
                      {columnTasks.length}
                    </span>
                  </header>
                  <ul aria-label={`Tareas ${TASK_STATUS_LABELS[status]}`} className="grid gap-3">
                    {columnTasks.map(task => task.id === editingId ? (
                      <li key={task.id}>
                        <Card className="p-4">
                          <TaskForm mode="edit" task={task} onSave={saveUpdate} onCancel={() => setEditingId(null)} />
                        </Card>
                      </li>
                    ) : (
                      <TaskCard
                        key={task.id}
                        task={task}
                        timezone={timezone}
                        onEdit={() => { setCreating(false); setEditingId(task.id); }}
                        onDelete={() => remove.mutateAsync(task.id)}
                        onMove={destination => moveTo(task, destination)}
                      />
                    ))}
                    {columnTasks.length === 0 && <li className="px-2 py-4 text-center text-xs text-muted">Sin tareas</li>}
                  </ul>
                  {status === "todo" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 w-full justify-start"
                      onClick={() => { setEditingId(null); setCreating(true); }}
                    >
                      <Plus size={14} aria-hidden="true" />
                      Añadir tarea
                    </Button>
                  )}
                </section>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
