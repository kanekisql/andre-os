import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  speech: {
    supported: true,
    listening: false,
    interim: "",
    voiceFragment: "voz reconocida",
    error: null as string | null,
    start: vi.fn(),
    stop: vi.fn(),
  },
  profile: { data: { default_workspace_id: "123e4567-e89b-42d3-a456-426614174000" as string | null } },
}));
vi.mock("@/features/profile/hooks/useProfile", () => ({ useProfile: () => mocks.profile }));
vi.mock("@/features/inbox/services/inboxService", () => ({ inboxService: { createInboxItem: mocks.create } }));
vi.mock("@/hooks/useSpeechRecognition", () => ({
  useSpeechRecognition: (onFinalText: (fragment: string) => void) => ({
    ...mocks.speech,
    start: () => { mocks.speech.start(); mocks.speech.listening = true; onFinalText(mocks.speech.voiceFragment); },
  }),
}));

import { CaptureIdeaCard } from "@/features/dashboard/CaptureIdeaCard";
import { InboxForm } from "@/features/inbox/components/InboxForm";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";

function renderWithProviders(element: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}

describe("captura compartida de la bandeja", () => {
  beforeEach(() => {
    mocks.create.mockReset().mockResolvedValue({ id: "new", workspace_id: workspaceId, content: "idea", source: "text", created_at: "now" });
    mocks.speech.supported = true;
    mocks.speech.listening = false;
    mocks.speech.error = null;
    mocks.speech.interim = "";
    mocks.speech.voiceFragment = "voz reconocida";
    mocks.profile = { data: { default_workspace_id: workspaceId } };
    mocks.speech.start.mockClear();
    mocks.speech.stop.mockClear();
  });

  it.each([
    ["Bandeja", <InboxForm workspaceId={workspaceId} />],
    ["Dashboard", <CaptureIdeaCard />],
  ])("%s guarda usando el formulario compartido", async (_name, element) => {
    const user = userEvent.setup();
    renderWithProviders(element);
    const textarea = screen.getByRole("textbox");
    await user.type(textarea, "  una idea  ");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith({ workspaceId, content: "una idea", source: "text" }));
    expect(await screen.findByText("Guardado en tu bandeja.")).toBeInTheDocument();
    expect(textarea).toHaveFocus();
    expect(textarea).toHaveValue("");
  });

  it("limpia el campo y deshabilita Limpiar", async () => {
    const user = userEvent.setup();
    renderWithProviders(<InboxForm workspaceId={workspaceId} />);
    const textarea = screen.getByRole("textbox");
    await user.type(textarea, "algo");
    await user.click(screen.getByRole("button", { name: "Limpiar" }));
    expect(textarea).toHaveValue("");
    expect(screen.getByRole("button", { name: "Limpiar" })).toBeDisabled();
  });

  it("limita los fragmentos dictados al máximo compartido", async () => {
    mocks.speech.voiceFragment = "v".repeat(2005);
    const user = userEvent.setup();
    renderWithProviders(<InboxForm workspaceId={workspaceId} />);
    await user.click(screen.getByRole("button", { name: "Dictar" }));
    expect(screen.getByRole("textbox")).toHaveValue("v".repeat(2000));
    expect(screen.getByText("2000/2000")).toHaveClass("text-danger");
  });

  it("expone interim en la zona role status de altura fija", () => {
    mocks.speech.listening = true;
    mocks.speech.interim = "palabras parciales";
    renderWithProviders(<InboxForm workspaceId={workspaceId} />);
    expect(screen.getByRole("status")).toHaveTextContent("palabras parciales");
    expect(screen.getByRole("status")).toHaveClass("h-5", "overflow-hidden");
  });

  it("añade dictado, conserva source voice y detiene al guardar", async () => {
    const user = userEvent.setup();
    const view = renderWithProviders(<InboxForm workspaceId={workspaceId} />);
    await user.click(screen.getByRole("button", { name: "Dictar" }));
    view.rerender(<QueryClientProvider client={new QueryClient()}><InboxForm workspaceId={workspaceId} /></QueryClientProvider>);
    expect(screen.getByRole("textbox")).toHaveValue("voz reconocida");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith({ workspaceId, content: "voz reconocida", source: "voice" }));
    expect(mocks.speech.stop).toHaveBeenCalled();
  });

  it("valida espacios y contenido mayor al máximo", async () => {
    renderWithProviders(<InboxForm workspaceId={workspaceId} />);
    const textarea = screen.getByRole("textbox");
    expect(textarea).toHaveAttribute("maxLength", "2000");
    fireEvent.change(textarea, { target: { value: "   " } });
    fireEvent.submit(textarea.closest("form")!);
    expect(await screen.findByText("Escribe una idea o pendiente.")).toBeInTheDocument();
    fireEvent.change(textarea, { target: { value: "a".repeat(2001) } });
    fireEvent.submit(textarea.closest("form")!);
    expect(await screen.findByText("Usa como máximo 2000 caracteres.")).toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("marca los umbrales del contador y oculta el guardado a los tres segundos", async () => {
    vi.useFakeTimers();
    try {
      renderWithProviders(<InboxForm workspaceId={workspaceId} />);
      const textarea = screen.getByRole("textbox");
      const counter = screen.getByText("0/2000");
      fireEvent.change(textarea, { target: { value: "a".repeat(1800) } });
      expect(counter).toHaveClass("text-brand");
      fireEvent.change(textarea, { target: { value: "a".repeat(2000) } });
      expect(counter).toHaveClass("text-danger");
      fireEvent.change(textarea, { target: { value: "idea" } });
      fireEvent.submit(textarea.closest("form")!);
      await act(async () => { await Promise.resolve(); });
      expect(screen.getByText("Guardado en tu bandeja.")).toBeInTheDocument();
      await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
      expect(screen.queryByText("Guardado en tu bandeja.")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("envía con Ctrl+Enter y bloquea el doble envío de clic y teclado", async () => {
    let resolveCreate: ((value: unknown) => void) | undefined;
    mocks.create.mockImplementationOnce(() => new Promise((resolve) => { resolveCreate = resolve; }));
    renderWithProviders(<InboxForm workspaceId={workspaceId} />);
    const textarea = screen.getByRole("textbox");
    fireEvent.change(textarea, { target: { value: "atajo" } });
    fireEvent.keyDown(textarea, { key: "Enter", ctrlKey: true });
    fireEvent.click(screen.getByRole("button", { name: /Guardando/ }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    await act(async () => { resolveCreate?.({ id: "new", workspace_id: workspaceId, content: "atajo", source: "text", created_at: "now" }); });
    await waitFor(() => expect(textarea).toHaveValue(""));
  });

  it("bloquea envíos duplicados mientras guarda y permite reintentar errores", async () => {
    const user = userEvent.setup();
    let resolveCreate: ((value: unknown) => void) | undefined;
    mocks.create.mockImplementationOnce(() => new Promise((resolve) => { resolveCreate = resolve; }));
    renderWithProviders(<InboxForm workspaceId={workspaceId} />);
    const textarea = screen.getByRole("textbox");
    await user.type(textarea, "pendiente");
    const saveButton = screen.getByRole("button", { name: "Guardar" });
    fireEvent.click(saveButton);
    fireEvent.click(saveButton);
    fireEvent.keyDown(textarea, { key: "Enter", ctrlKey: true });
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Guardando…" })).toBeDisabled();
    await act(async () => { resolveCreate?.({ id: "new", workspace_id: workspaceId, content: "pendiente", source: "text", created_at: "now" }); });
    await waitFor(() => expect(textarea).toHaveValue(""));

    mocks.create.mockRejectedValueOnce(new Error("falló el servicio"));
    await user.type(textarea, "reintentar");
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Ocurrió un error. Inténtalo de nuevo.")).toBeInTheDocument();
    expect(textarea).toHaveValue("reintentar");
  });

  it("muestra aviso y controles de workspace y de soporte de voz", () => {
    mocks.speech.supported = false;
    const { rerender } = renderWithProviders(<InboxForm workspaceId="" />);
    expect(screen.getByText("No se puede guardar porque tu perfil todavía no tiene un espacio asignado.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Dictar" })).not.toBeInTheDocument();
    rerender(<QueryClientProvider client={new QueryClient()}><InboxForm workspaceId={workspaceId} /></QueryClientProvider>);
    expect(screen.getByText("Tu navegador no soporta dictado por voz: usa el teclado.")).toBeInTheDocument();
  });
});
