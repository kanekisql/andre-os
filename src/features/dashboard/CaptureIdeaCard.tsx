import { Lightbulb } from "lucide-react";
import { Card, CardHeader } from "@/components/ui";
import { InboxCaptureForm } from "@/features/inbox/components/InboxCaptureForm";
import { useProfile } from "@/features/profile/hooks/useProfile";

export function CaptureIdeaCard() {
  const profile = useProfile();
  const workspaceId = profile.data?.default_workspace_id ?? "";

  return (
    <Card>
      <CardHeader title="Capturar una idea" icon={Lightbulb} />
      <InboxCaptureForm
        workspaceId={workspaceId}
        workspacePending={profile.isPending}
        label="Idea o pendiente"
        hideLabel
        rows={4}
        placeholder="Escribe o dicta: «El sábado debo publicar los perfumes y estudiar francés»"
      />
    </Card>
  );
}
