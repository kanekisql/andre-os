import { Fragment, useRef, useState, type DragEvent as ReactDragEvent } from "react";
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
import { dropIndexFromPointer, planColumnMove, TASK_DRAG_DATA_TYPE } from "@/features/tasks/lib/taskDrop";
import { groupByStatus } from "@/features/tasks/lib/taskPosition";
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
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<TaskStatus | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [movingTaskIds, setMovingTaskIds] = useState<Set<string>>(() => new Set());
  const [announcement, setAnnouncement] = useState("");
  const draggingTaskIdRef = useRef<string | null>(null);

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

  function clearDragState() {
    draggingTaskIdRef.current = null;
    setDraggingTaskId(null);
    setOverColumn(null);
    setDropIndex(null);
  }

  function startDragging(taskId: string) {
    draggingTaskIdRef.current = taskId;
    setDraggingTaskId(taskId);
  }

  function isTaskDrag(event: ReactDragEvent<HTMLElement>): boolean {
    return draggingTaskIdRef.current !== null
      && Array.from(event.dataTransfer.types).includes(TASK_DRAG_DATA_TYPE);
  }

  function targetIndexFor(event: ReactDragEvent<HTMLElement>): number {
    const cardRects = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-task-card='true']"))
      .map(card => {
        const rect = card.getBoundingClientRect();
        return { top: rect.top, height: rect.height };
      });
    return dropIndexFromPointer(cardRects, event.clientY);
  }

  function handleDragOver(status: TaskStatus, event: ReactDragEvent<HTMLElement>) {
    if (!isTaskDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setOverColumn(status);
    setDropIndex(targetIndexFor(event));
  }

  function handleDragLeave(status: TaskStatus, event: ReactDragEvent<HTMLElement>) {
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    if (overColumn !== status) return;
    setOverColumn(null);
    setDropIndex(null);
  }

  async function persistMoves(moves: Parameters<typeof move.mutateAsync>[0][], status: TaskStatus) {
    if (moves.length === 0) return;
    const movingIds = moves.map(input => input.id);
    setMovingTaskIds(current => new Set([...current, ...movingIds]));
    try {
      for (const input of moves) await move.mutateAsync(input);
      setAnnouncement(`Tarea movida a ${TASK_STATUS_LABELS[status]}`);
    } catch (error) {
      setAnnouncement(errorMessage(error));
    } finally {
      setMovingTaskIds(current => {
        const next = new Set(current);
        movingIds.forEach(id => next.delete(id));
        return next;
      });
    }
  }

  function handleDrop(status: TaskStatus, event: ReactDragEvent<HTMLElement>) {
    if (!isTaskDrag(event)) return;
    event.preventDefault();
    const movingId = event.dataTransfer.getData(TASK_DRAG_DATA_TYPE);
    const currentTasks = query.data ?? [];
    const targetIndex = targetIndexFor(event);
    clearDragState();
    if (!movingId || movingId !== draggingTaskId || movingTaskIds.has(movingId)) return;
    const planned = planColumnMove({ tasks: currentTasks, movingId, toStatus: status, targetIndex });
    void persistMoves(planned, status);
  }

  function moveTo(task: Task, status: TaskStatus) {
    if (movingTaskIds.has(task.id)) return;
    const currentTasks = query.data ?? [];
    const targetIndex = groupByStatus(currentTasks)[status].length;
    const planned = planColumnMove({ tasks: currentTasks, movingId: task.id, toStatus: status, targetIndex });
    void persistMoves(planned, status);
  }

  function resetMutationErrors() {
    create.reset();
    update.reset();
    remove.reset();
    move.reset();
    setAnnouncement("");
  }

  return (
    <section className="grid gap-4" aria-label="Tablero de tareas">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-ink">Tablero</h2>
          <p className="hidden text-xs text-muted md:block">Arrastra las tarjetas o usa «Mover tarea a» para cambiar de columna.</p>
        </div>
        <Button onClick={() => { setEditingId(null); setCreating(true); }}>
          <Plus size={16} aria-hidden="true" />
          Nueva tarea
        </Button>
      </div>

      <p className="sr-only" aria-live="polite">{announcement}</p>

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
              const columnIsOver = overColumn === status && dropIndex !== null;
              const insertionMarker = (
                <li aria-hidden="true" className="h-2 px-1">
                  <span className="block h-0.5 rounded-full bg-brand/60" />
                </li>
              );
              return (
                <section
                  key={status}
                  aria-labelledby={headingId}
                  className={`min-w-0 rounded-2xl border border-line bg-surface-2/50 p-3 sm:p-4 ${columnIsOver ? "ring-2 ring-brand/40" : ""}`}
                  onDragEnter={event => handleDragOver(status, event)}
                  onDragOver={event => handleDragOver(status, event)}
                  onDragLeave={event => handleDragLeave(status, event)}
                  onDrop={event => handleDrop(status, event)}
                >
                  <header className="mb-3 flex items-center justify-between gap-2">
                    <h3 id={headingId} className="text-sm font-semibold text-ink">{TASK_STATUS_LABELS[status]}</h3>
                    <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs text-muted" aria-label={`${columnTasks.length} tareas`}>
                      {columnTasks.length}
                    </span>
                  </header>
                  <ul aria-label={`Tareas ${TASK_STATUS_LABELS[status]}`} className="grid gap-3">
                    {columnTasks.map((task, index) => (
                      <Fragment key={task.id}>
                        {columnIsOver && dropIndex === index && insertionMarker}
                        {task.id === editingId ? (
                          <li>
                            <Card className="p-4">
                              <TaskForm mode="edit" task={task} onSave={saveUpdate} onCancel={() => setEditingId(null)} />
                            </Card>
                          </li>
                        ) : (
                          <TaskCard
                            task={task}
                            timezone={timezone}
                            isMoving={movingTaskIds.has(task.id)}
                            onDragStartTask={startDragging}
                            onDragEndTask={clearDragState}
                            onEdit={() => { setCreating(false); setEditingId(task.id); }}
                            onDelete={() => remove.mutateAsync(task.id)}
                            onMove={destination => moveTo(task, destination)}
                          />
                        )}
                      </Fragment>
                    ))}
                    {columnIsOver && dropIndex === columnTasks.length && insertionMarker}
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
