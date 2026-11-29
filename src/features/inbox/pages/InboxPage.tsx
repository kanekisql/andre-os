import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/layout/PageHeader";
import { InboxForm } from "@/features/inbox/components/InboxForm";
import { InboxList } from "@/features/inbox/components/InboxList";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { Button, FormError, Spinner } from "@/components/ui";
export function InboxPage(){const profile=useProfile();if(profile.isPending)return <Spinner label="Cargando tu perfil"/>;if(profile.isError||!profile.data?.default_workspace_id)return <div className="grid gap-3"><FormError>{profile.error instanceof Error?profile.error.message:"Tu perfil aún no está listo"}</FormError><Button variant="secondary" onClick={()=>void profile.refetch()}>Reintentar</Button></div>;return <><PageHeader title="Bandeja" description="Captura rápida de ideas y pendientes."/><div className="grid gap-6"><Card><InboxForm workspaceId={profile.data.default_workspace_id}/></Card><InboxList workspaceId={profile.data.default_workspace_id} timezone={profile.data.timezone}/></div></>;}
