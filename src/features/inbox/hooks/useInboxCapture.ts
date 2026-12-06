import { useCallback, useEffect, useRef, useState } from "react";
import { useCreateInboxItem } from "@/features/inbox/hooks/useCreateInboxItem";
import { createInboxItemSchema } from "@/features/inbox/schemas/inboxSchemas";
import type { InboxSource } from "@/features/inbox/types";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { INBOX_MAX_LENGTH } from "@/features/inbox/constants";

export type InboxCaptureStatus = "idle" | "saving" | "saved" | "error";

export function useInboxCapture(workspaceId: string) {
  const [text, setText] = useState("");
  const [source, setSource] = useState<InboxSource>("text");
  const [status, setStatus] = useState<InboxCaptureStatus>("idle");
  const [error, setError] = useState("");
  const requestInFlight = useRef(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mutation = useCreateInboxItem(workspaceId);

  const appendFinalText = useCallback((fragment: string) => {
    if (!fragment) return;
    setText((current) => {
      const separator = current.trim() ? " " : "";
      const available = INBOX_MAX_LENGTH - current.length - separator.length;
      return `${current}${separator}${fragment.slice(0, Math.max(0, available))}`;
    });
    setSource("voice");
    setStatus("idle");
    setError("");
  }, []);
  const speech = useSpeechRecognition(appendFinalText);

  const clearSavedTimer = useCallback(() => {
    if (savedTimer.current) {
      clearTimeout(savedTimer.current);
      savedTimer.current = null;
    }
  }, []);

  useEffect(() => () => clearSavedTimer(), [clearSavedTimer]);

  const updateText = useCallback((value: string) => {
    clearSavedTimer();
    setText(value);
    setStatus("idle");
    setError("");
  }, [clearSavedTimer]);

  const clear = useCallback(() => {
    if (speech.listening) speech.stop();
    clearSavedTimer();
    setText("");
    setSource("text");
    setStatus("idle");
    setError("");
  }, [clearSavedTimer, speech]);

  const submit = useCallback(async () => {
    if (requestInFlight.current) return false;
    if (!workspaceId) {
      setStatus("error");
      setError("Tu perfil todavía no tiene un espacio asignado.");
      return false;
    }
    const parsed = createInboxItemSchema.safeParse({ workspaceId, content: text, source });
    if (!parsed.success) {
      setStatus("error");
      setError(parsed.error.issues[0]?.message ?? "Revisa el texto.");
      return false;
    }

    requestInFlight.current = true;
    clearSavedTimer();
    setError("");
    setStatus("saving");
    if (speech.listening) speech.stop();
    try {
      await mutation.mutateAsync(parsed.data);
      setText("");
      setSource("text");
      setStatus("saved");
      savedTimer.current = setTimeout(() => {
        setStatus("idle");
        savedTimer.current = null;
      }, 3000);
      return true;
    } catch (err) {
      setError(mapSupabaseError(err).message);
      setStatus("error");
      return false;
    } finally {
      requestInFlight.current = false;
    }
  }, [clearSavedTimer, mutation, speech, source, text, workspaceId]);

  return {
    text,
    source,
    status,
    error,
    speech,
    updateText,
    clear,
    submit,
    length: text.length,
    remaining: INBOX_MAX_LENGTH - text.length,
    canSubmit: Boolean(workspaceId && text.trim()) && status !== "saving",
  };
}
