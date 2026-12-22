import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/Card";

interface StatCardProps {
  label: string;
  /** `null` significa "aún sin datos conectados": se muestra un guion, nunca un número inventado. */
  value: number | string | null;
  hint?: string;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
  icon: LucideIcon;
}

export function StatCard({ label, value, hint, loading = false, error, onRetry, icon: Icon }: StatCardProps) {
  return (
    <Card className="flex items-start justify-between gap-3 p-4" aria-busy={loading || undefined}>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className="mt-1 text-2xl font-semibold tracking-tight text-ink">
          {loading ? <span className="inline-block h-8 w-12 animate-pulse rounded bg-surface-2 motion-reduce:animate-none" aria-label={`${label}: cargando`} role="status" /> : value ?? "—"}
        </p>
        {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
        {error && <p className="mt-1 text-xs text-danger" role="alert">{error}</p>}
        {error && onRetry && <button type="button" className="mt-1 rounded text-xs font-medium text-brand underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" onClick={onRetry}>Reintentar</button>}
      </div>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
        <Icon className="size-4" aria-hidden />
      </span>
    </Card>
  );
}
