import { needsRebalance, positionBetween, rebalance } from "@/features/tasks/lib/taskPosition";
import type { MoveTaskInput } from "@/features/tasks/schemas/taskSchemas";
import type { Task, TaskStatus } from "@/features/tasks/types";

export const TASK_DRAG_DATA_TYPE = "application/x-andre-task-id";

export function computeDropPosition(
  columnTasks: Task[],
  movingId: string,
  targetIndex: number,
): { position: number; needsRebalance: boolean } {
  const neighbors = columnTasks.filter(task => task.id !== movingId);
  const index = Math.max(0, Math.min(neighbors.length, Math.trunc(targetIndex)));
  const before = neighbors[index - 1]?.position ?? null;
  const after = neighbors[index]?.position ?? null;
  const crowded = before !== null && after !== null && needsRebalance(before, after);

  return { position: positionBetween(before, after), needsRebalance: crowded };
}

interface PlanColumnMoveOptions {
  tasks: Task[];
  movingId: string;
  toStatus: TaskStatus;
  targetIndex: number;
}

export function planColumnMove({ tasks, movingId, toStatus, targetIndex }: PlanColumnMoveOptions): MoveTaskInput[] {
  const movingTask = tasks.find(task => task.id === movingId);
  if (!movingTask) return [];

  const targetColumn = tasks
    .filter(task => task.status === toStatus)
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
  const previousIndex = movingTask.status === toStatus
    ? targetColumn.findIndex(task => task.id === movingId)
    : -1;
  let insertionIndex = Math.max(0, Math.min(targetColumn.length, Math.trunc(targetIndex)));
  if (previousIndex >= 0 && previousIndex < insertionIndex) insertionIndex -= 1;

  const newColumn = targetColumn.filter(task => task.id !== movingId);
  newColumn.splice(insertionIndex, 0, movingTask);
  if (movingTask.status === toStatus && sameOrder(targetColumn, newColumn)) return [];

  const drop = computeDropPosition(targetColumn, movingId, insertionIndex);
  if (!drop.needsRebalance) {
    return [{ id: movingId, status: toStatus, position: drop.position }];
  }

  const positions = rebalance(newColumn.map(task => task.id));
  return newColumn.flatMap(task => {
    const position = positions.get(task.id)!;
    if (task.status === toStatus && task.position === position) return [];
    return [{ id: task.id, status: toStatus, position }];
  });
}

export function dropIndexFromPointer(cardRects: { top: number; height: number }[], clientY: number): number {
  for (let index = 0; index < cardRects.length; index += 1) {
    const rect = cardRects[index];
    if (clientY < rect.top + rect.height / 2) return index;
  }
  return cardRects.length;
}

function sameOrder(first: Task[], second: Task[]): boolean {
  return first.length === second.length && first.every((task, index) => task.id === second[index]?.id);
}
