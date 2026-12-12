import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";

interface QuickTaskFormProps {
  date: string;
  onCreateTask: (title: string) => Promise<void>;
  error: string | null;
  pending: boolean;
}

export function QuickTaskForm({ date, onCreateTask, error, pending }: QuickTaskFormProps) {
  const [title, setTitle] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      await onCreateTask(title);
      setTitle("");
    } catch {
      // El error se presenta en la región de alerta proporcionada por la página.
    }
  }

  return (
    <form className="grid gap-2 border-b border-line pb-4 sm:grid-cols-[1fr_auto] sm:items-end" onSubmit={event => void submit(event)}>
      <label className="grid gap-1 text-sm font-medium text-ink" htmlFor="quick-calendar-task">
        Nueva tarea para este día
        <input id="quick-calendar-task" value={title} onChange={event => setTitle(event.currentTarget.value)} maxLength={200} className="h-10 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" />
      </label>
      <Button type="submit" variant="secondary" disabled={pending}>Crear tarea</Button>
      {error && <p className="text-sm text-danger sm:col-span-2" role="alert">{error}</p>}
      <p className="sr-only" aria-live="polite">Fecha de vencimiento: {date}</p>
    </form>
  );
}
