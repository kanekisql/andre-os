import { describe, expect, it } from "vitest";
import { linkedTasksByIdea } from "@/features/tasks/lib/linkedTasksByIdea";
import type { Task } from "@/features/tasks/types";

const task = (id: string, sourceInboxItemId: string | null): Task => ({
  id,
  workspace_id: "workspace",
  title: `Tarea ${id}`,
  description: null,
  status: "todo",
  priority: "medium",
  due_date: null,
  completed_at: null,
  position: 1024,
  source_inbox_item_id: sourceInboxItemId,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});

describe("linkedTasksByIdea", () => {
  it("devuelve un mapa vacío si no hay tareas", () => {
    expect(linkedTasksByIdea([])).toEqual(new Map());
  });

  it("mapea varias tareas por idea e ignora las que no tienen origen", () => {
    const first = task("task-1", "idea-1");
    const unlinked = task("task-2", null);
    const second = task("task-3", "idea-2");

    expect(linkedTasksByIdea([first, unlinked, second])).toEqual(new Map([
      ["idea-1", first],
      ["idea-2", second],
    ]));
  });
});
