import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button, FormError } from "@/components/ui";
import type { InboxItem } from "@/features/inbox/types";
import { updateInboxItemSchema } from "@/features/inbox/schemas/inboxSchemas";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import { formatCaptureDate } from "@/lib/date";

interface InboxItemRowProps {
  item: InboxItem;
  timezone: string;
  onDelete: () => Promise<void>;
  onUpdate: (content: string) => Promise<unknown>;
}

export function InboxItemRow({ item, timezone, onDelete, onUpdate }: InboxItemRowProps) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [content, setContent] = useState(item.content);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const deleteInFlight = useRef(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const date = formatCaptureDate(item.created_at, timezone);
  const dirty = content.trim() !== item.content;

  useEffect(() => {
    if (editing) {
      textarea.current?.focus();
      textarea.current?.setSelectionRange(content.length, content.length);
    }
  }, [editing, content.length]);

  useEffect(() => {
    if (confirming) cancel.current?.focus();
  }, [confirming]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current || !dirty) return;
    const parsed = updateInboxItemSchema.safeParse({ id: item.id, content });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Revisa el texto.");
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      await onUpdate(parsed.data.content);
      setContent(parsed.data.content);
      setEditing(false);
    } catch (cause) {
      setError(mapSupabaseError(cause).message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function cancelEdit() {
    setContent(item.content);
    setError("");
    setEditing(false);
  }

  function handleKeys(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      cancelEdit();
    }
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void submit(event);
    }
  }

  async function confirmDelete() {
    if (deleteInFlight.current) return;
    deleteInFlight.current = true;
    try {
      await onDelete();
    } catch {
      // InboxList conserva y presenta el error de la mutación.
    } finally {
      deleteInFlight.current = false;
    }
  }

  return (
    <li
      aria-busy={busy}
      className={`rounded-xl border border-line bg-surface p-3 transition-colors hover:border-brand/40 focus-within:border-brand/50 sm:p-4 ${busy ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          {editing ? (
            <form className="grid gap-2" onSubmit={submit}>
              <label className="sr-only" htmlFor={`edit-${item.id}`}>Editar idea</label>
              <textarea
                ref={textarea}
                id={`edit-${item.id}`}
                maxLength={2000}
                value={content}
                onChange={(event) => setContent(event.target.value)}
                onKeyDown={handleKeys}
                rows={3}
                className="w-full rounded-lg border border-line bg-canvas p-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                aria-describedby={`edit-count-${item.id} edit-error-${item.id}`}
              />
              <div className="flex items-center justify-between text-xs text-muted">
                <span id={`edit-count-${item.id}`}>{content.length}/2000</span>
                <span>Ctrl/Cmd + Enter para guardar</span>
              </div>
              <div className="flex gap-2">
                <Button size="sm" type="submit" disabled={busy || !dirty || !content.trim()}>
                  {busy ? "Guardando…" : "Guardar"}
                </Button>
                <Button size="sm" variant="secondary" type="button" disabled={busy} onClick={cancelEdit}>
                  Cancelar
                </Button>
              </div>
              {error && (
                <div id={`edit-error-${item.id}`} role="alert">
                  <FormError>{error}</FormError>
                  <Button size="sm" variant="ghost" type="button" onClick={() => setError("")}>Cerrar</Button>
                </div>
              )}
            </form>
          ) : (
            <>
              <p className="whitespace-pre-wrap break-words text-sm text-ink">{item.content}</p>
              <time className="mt-2 block text-xs text-muted" dateTime={item.created_at} title={date.title}>
                {date.label}
                {item.source === "voice" && <span className="ml-2 rounded-full bg-surface-2 px-2 py-0.5">Dictado</span>}
              </time>
            </>
          )}
        </div>
        {!editing && (
          <div className="flex shrink-0 gap-1">
            {/* Fase 3: aquí irá «Convertir en tarea» (tasks.source_inbox_item_id) */}
            <Button
              size="md"
              variant="ghost"
              className="h-9 w-9 px-0"
              disabled={busy}
              aria-label="Editar idea"
              onClick={() => { setError(""); setEditing(true); }}
            >
              <Pencil size={16} aria-hidden="true" />
            </Button>
            <Button
              size="md"
              variant="ghost"
              className="h-9 w-9 px-0"
              disabled={busy}
              aria-label="Eliminar idea"
              onClick={() => { setError(""); setConfirming(true); }}
            >
              <Trash2 size={16} aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
      {confirming && (
        <div
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-2 p-3"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setConfirming(false);
            }
          }}
        >
          <span className="text-sm text-ink">¿Eliminar esta idea?</span>
          <div className="flex gap-2">
            <button
              ref={cancel}
              type="button"
              className="h-9 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              onClick={() => setConfirming(false)}
            >
              Cancelar
            </button>
            <Button size="sm" variant="primary" onClick={() => void confirmDelete()}>Eliminar</Button>
          </div>
        </div>
      )}
      {error && !editing && (
        <div className="mt-2" role="alert">
          <FormError>{error}</FormError>
          <Button size="sm" variant="ghost" type="button" onClick={() => setError("")}>Cerrar</Button>
        </div>
      )}
    </li>
  );
}
