import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { InboxItem } from "@/features/inbox/types";
import { InboxItemRow } from "@/features/inbox/components/InboxItemRow";

const item: InboxItem = { id: "550e8400-e29b-41d4-a716-446655440000", workspace_id: "workspace", content: "Una idea", source: "text", created_at: "2026-11-22T10:12:13.000Z" };
function renderRow(overrides: Partial<React.ComponentProps<typeof InboxItemRow>> = {}) {
  const onDelete = vi.fn().mockResolvedValue(undefined);
  const onUpdate = vi.fn().mockResolvedValue(undefined);
  const actualDelete = overrides.onDelete ?? onDelete;
  const actualUpdate = overrides.onUpdate ?? onUpdate;
  const view = render(<InboxItemRow item={item} timezone="America/Lima" onDelete={actualDelete} onUpdate={actualUpdate} {...overrides} />);
  return { ...view, onDelete: actualDelete, onUpdate: actualUpdate };
}

describe("InboxItemRow", () => {
  it("renderiza contenido y fecha accesible; muestra Dictado solo para source voice", () => {
    const { rerender } = renderRow();
    const time = screen.getByText(/nov/i).closest("time");
    expect(screen.getByText("Una idea")).toBeInTheDocument();
    expect(time).toHaveAttribute("dateTime", item.created_at);
    expect(time).toHaveAttribute("title");
    expect(screen.queryByText("Dictado")).not.toBeInTheDocument();
    rerender(<InboxItemRow item={{ ...item, source: "voice" }} timezone="America/Lima" onDelete={vi.fn()} onUpdate={vi.fn()} />);
    expect(screen.getByText("Dictado")).toBeInTheDocument();
  });

  it("abre edición con foco, guarda contenido recortado y permite cancelar y Escape", async () => {
    const user = userEvent.setup();
    const { onUpdate } = renderRow();
    await user.click(screen.getByRole("button", { name: "Editar idea" }));
    const input = screen.getByRole("textbox", { name: "Editar idea" });
    expect(input).toHaveFocus();
    await user.clear(input);
    await user.type(input, " texto nuevo ");
    expect(screen.getByText("13/2000")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith("texto nuevo"));
    await user.click(screen.getByRole("button", { name: "Editar idea" }));
    const edit = screen.getByRole("textbox", { name: "Editar idea" });
    await user.clear(edit);
    await user.type(edit, "otro");
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    await user.click(screen.getByRole("button", { name: "Editar idea" }));
    screen.getByRole("textbox", { name: "Editar idea" });
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("bloquea guardar sin cambios o vacío y envía Ctrl+Enter una sola vez", async () => {
    const user = userEvent.setup();
    let finish!: () => void;
    const onUpdate = vi.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
    renderRow({ onUpdate });
    await user.click(screen.getByRole("button", { name: "Editar idea" }));
    const input = screen.getByRole("textbox", { name: "Editar idea" });
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
    await user.clear(input);
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
    await user.type(input, " cambio ");
    fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
    fireEvent.click(screen.getByRole("button", { name: "Guardando…" }));
    expect(onUpdate).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  it("muestra error de edición con botón Cerrar", async () => {
    const user = userEvent.setup();
    const { onUpdate } = renderRow({ onUpdate: vi.fn().mockRejectedValue(new Error("fallo")) });
    await user.click(screen.getByRole("button", { name: "Editar idea" }));
    await user.type(screen.getByRole("textbox", { name: "Editar idea" }), " cambio");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Ocurrió un error. Inténtalo de nuevo.")).toBeInTheDocument();
    const close = screen.getByRole("button", { name: "Cerrar" });
    expect(close).toHaveAttribute("type", "button");
    await user.click(close);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(onUpdate).toHaveBeenCalledTimes(1);
  });

  it("requiere confirmación para borrar, enfoca Cancelar y respeta Cancelar y Escape", async () => {
    const user = userEvent.setup();
    const { onDelete } = renderRow();
    await user.click(screen.getByRole("button", { name: "Eliminar idea" }));
    expect(onDelete).not.toHaveBeenCalled();
    expect(screen.getByText("¿Eliminar esta idea?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancelar" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByText("¿Eliminar esta idea?")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Eliminar idea" }));
    await user.tab();
    expect(screen.getByRole("button", { name: "Eliminar" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByText("¿Eliminar esta idea?")).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Eliminar idea" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onDelete).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Eliminar idea" }));
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledTimes(1));
  });

  it("confirma borrar una vez aunque se pulse dos veces", async () => {
    const user = userEvent.setup();
    let resolveDelete!: () => void;
    const onDelete = vi.fn(() => new Promise<void>((resolve) => { resolveDelete = resolve; }));
    renderRow({ onDelete });
    await user.click(screen.getByRole("button", { name: "Eliminar idea" }));
    const button = screen.getByRole("button", { name: "Eliminar" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onDelete).toHaveBeenCalledTimes(1);
    await act(async () => resolveDelete());
  });
});
