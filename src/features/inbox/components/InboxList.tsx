import { Inbox } from "lucide-react";
import { Button, EmptyState, FormError, Spinner } from "@/components/ui";
import { InboxItemRow } from "@/features/inbox/components/InboxItemRow";
import { useInboxItems } from "@/features/inbox/hooks/useInboxItems";
import { useDeleteInboxItem } from "@/features/inbox/hooks/useDeleteInboxItem";
import { useUpdateInboxItem } from "@/features/inbox/hooks/useUpdateInboxItem";
import { useInboxCount } from "@/features/inbox/hooks/useInboxCount";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";

export function InboxList({ workspaceId, timezone }: { workspaceId: string; timezone: string }) {
  const query = useInboxItems(workspaceId);
  const count = useInboxCount(workspaceId);
  const remove = useDeleteInboxItem(workspaceId);
  const update = useUpdateInboxItem(workspaceId);

  if (query.isPending) return <Spinner label="Cargando tu bandeja" />;
  if (query.isError && !query.data) {
    return (
      <div className="grid gap-3">
        <FormError>{mapSupabaseError(query.error).message}</FormError>
        <Button variant="secondary" onClick={() => void query.refetch()}>Reintentar</Button>
      </div>
    );
  }

  const byId = new Map(query.data.pages.flatMap((page) => page.items).map((item) => [item.id, item]));
  const items = [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
  if (!items.length) return <EmptyState icon={Inbox} title="Tu bandeja está vacía" description="Captura aquí ideas y pendientes para revisarlos después." />;

  const total = count.data === undefined ? undefined : Math.max(items.length, count.data);
  return (
    <section className="grid gap-3">
      {remove.isError && (
        <div className="grid gap-2" role="alert">
          <FormError>{mapSupabaseError(remove.error).message}</FormError>
          <Button type="button" variant="secondary" onClick={() => remove.reset()}>Cerrar</Button>
        </div>
      )}
      <p className="text-xs text-muted" aria-live="polite">
        Mostrando {items.length}{total === undefined ? "" : ` de ${total}`}
      </p>
      <ul aria-label="Ideas de tu bandeja" className="grid gap-3">
        {items.map((item) => (
          <InboxItemRow
            key={item.id}
            item={item}
            timezone={timezone}
            onDelete={() => remove.mutateAsync(item.id)}
            onUpdate={(content) => update.mutateAsync({ id: item.id, content })}
          />
        ))}
      </ul>
      {query.isFetchNextPageError && (
        <div className="grid gap-2" role="alert">
          <FormError>{mapSupabaseError(query.error).message}</FormError>
          <Button variant="secondary" onClick={() => void query.fetchNextPage()}>Reintentar</Button>
        </div>
      )}
      {query.hasNextPage && (
        <Button
          variant="secondary"
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {query.isFetchingNextPage ? "Cargando…" : "Cargar más"}
        </Button>
      )}
    </section>
  );
}
