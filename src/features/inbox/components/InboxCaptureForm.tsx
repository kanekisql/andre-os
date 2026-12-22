import { useId, useRef, type FormEvent, type KeyboardEvent } from "react";
import { CheckCircle2, Mic, MicOff } from "lucide-react";
import { Button, FormError } from "@/components/ui";
import { INBOX_MAX_LENGTH } from "@/features/inbox/constants";
import { useInboxCapture } from "@/features/inbox/hooks/useInboxCapture";
import { cn } from "@/lib/cn";

interface InboxCaptureFormProps {
  workspaceId: string;
  label: string;
  hideLabel?: boolean;
  placeholder?: string;
  rows?: number;
  idPrefix?: string;
  workspacePending?: boolean;
}

export function InboxCaptureForm({
  workspaceId,
  label,
  hideLabel = false,
  placeholder,
  rows = 3,
  idPrefix,
  workspacePending = false,
}: InboxCaptureFormProps) {
  const generatedId = useId();
  const fieldId = `${idPrefix ?? "inbox-capture"}-${generatedId}`;
  const countId = `${fieldId}-count`;
  const statusId = `${fieldId}-status`;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const capture = useInboxCapture(workspaceId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await capture.submit();
    if (saved) textareaRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      void capture.submit().then((saved) => {
        if (saved) textareaRef.current?.focus();
      });
    }
  }

  const countColor = capture.length >= INBOX_MAX_LENGTH
    ? "text-danger"
    : capture.length >= 1800
      ? "text-brand"
      : "text-muted";

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="grid gap-3">
      <label htmlFor={fieldId} className={cn("text-sm font-medium", hideLabel && "sr-only")}>
        {label}
      </label>
      <textarea
        ref={textareaRef}
        id={fieldId}
        value={capture.text}
        onChange={(event) => capture.updateText(event.target.value)}
        onKeyDown={handleKeyDown}
        maxLength={INBOX_MAX_LENGTH}
        rows={rows}
        placeholder={placeholder}
        aria-describedby={`${countId} ${statusId}`}
        className="w-full resize-y rounded-xl border border-line bg-surface-2 p-3 text-sm text-ink placeholder:text-muted/70 focus:border-brand/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
      />

      <div className="flex flex-wrap items-center gap-2">
        <span id={countId} className={cn("mr-auto text-xs", countColor)}>
          {capture.length}/{INBOX_MAX_LENGTH}
        </span>
        {capture.speech.supported ? (
          <Button
            variant="secondary"
            size="sm"
            type="button"
            aria-pressed={capture.speech.listening}
            onClick={() => capture.speech.listening ? capture.speech.stop() : capture.speech.start()}
            className={cn(capture.speech.listening && "border-danger/50 text-danger")}
          >
            {capture.speech.listening ? (
              <>
                <span className="size-2 rounded-full bg-danger motion-safe:animate-pulse" aria-hidden="true" />
                <MicOff className="size-4" aria-hidden="true" />
                Detener
              </>
            ) : (
              <><Mic className="size-4" aria-hidden="true" />Dictar</>
            )}
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="sm"
          type="button"
          onClick={capture.clear}
          disabled={!capture.text || capture.status === "saving"}
        >
          Limpiar
        </Button>
        <Button
          type="submit"
          disabled={!capture.canSubmit || !workspaceId}
          className="w-full sm:ml-auto sm:w-auto"
        >
          {capture.status === "saving" ? "Guardando…" : "Guardar"}
        </Button>
      </div>

      <div id={statusId} className="h-5 overflow-hidden text-sm" role="status" aria-live="polite">
        {capture.speech.listening && capture.speech.interim ? (
          <p className="truncate text-xs italic text-muted">{capture.speech.interim}</p>
        ) : capture.status === "saved" ? (
          <p className="flex items-center gap-1.5 text-success">
            <CheckCircle2 className="size-4" aria-hidden="true" />
            Guardado en tu bandeja.
          </p>
        ) : capture.status === "error" ? (
          <FormError>{capture.error}</FormError>
        ) : capture.speech.error ? (
          <p className="text-danger" role="alert">{capture.speech.error}</p>
        ) : null}
      </div>

      {!workspaceId && !workspacePending ? (
        <p className="text-[11px] leading-relaxed text-muted">
          No se puede guardar porque tu perfil todavía no tiene un espacio asignado.
        </p>
      ) : (
        <p className="text-[11px] leading-relaxed text-muted">
          {capture.speech.supported
            ? "El dictado lo procesa el reconocimiento de voz de tu navegador; esta app no graba ni envía audio."
            : "Tu navegador no soporta dictado por voz: usa el teclado."}
        </p>
      )}
    </form>
  );
}
