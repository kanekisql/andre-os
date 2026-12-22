import { InboxCaptureForm } from "@/features/inbox/components/InboxCaptureForm";

export function InboxForm({ workspaceId }: { workspaceId: string }) {
  return (
    <InboxCaptureForm
      workspaceId={workspaceId}
      label="¿Qué tienes en mente?"
      rows={3}
    />
  );
}
