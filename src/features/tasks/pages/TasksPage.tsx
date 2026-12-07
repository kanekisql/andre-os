import { PageHeader } from "@/components/layout/PageHeader";
import { Button, FormError, Spinner } from "@/components/ui";
import { TaskBoard } from "@/features/tasks/components/TaskBoard";
import { useProfile } from "@/features/profile/hooks/useProfile";

export function TasksPage() {
  const profile = useProfile();

  if (profile.isPending) return <Spinner label="Cargando tu perfil" />;
  if (profile.isError || !profile.data?.default_workspace_id) {
    return (
      <div className="grid gap-3">
        <FormError>{profile.error instanceof Error ? profile.error.message : "Tu perfil aún no está listo"}</FormError>
        <Button variant="secondary" onClick={() => void profile.refetch()}>Reintentar</Button>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Tareas" description="Organiza tu trabajo en un tablero." />
      <TaskBoard workspaceId={profile.data.default_workspace_id} timezone={profile.data.timezone} />
    </>
  );
}
