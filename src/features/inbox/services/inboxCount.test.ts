import { beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: mocked }));
import { inboxService } from "@/features/inbox/services/inboxService";

const workspaceId = "123e4567-e89b-42d3-a456-426614174000";
let result: { count: number | null; error: unknown };
function setup() {
  const query: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const name of ["select", "eq"]) query[name] = vi.fn(() => query);
  query.then = vi.fn((resolve) => Promise.resolve(result).then(resolve));
  mocked.from.mockReturnValue(query);
  return query;
}

describe("inboxService.countInboxItems", () => {
  beforeEach(() => { result = { count: 0, error: null }; mocked.from.mockReset(); });
  it("solicita un conteo exacto y devuelve el valor", async () => {
    result.count = 12;
    const query = setup();
    await expect(inboxService.countInboxItems({ workspaceId })).resolves.toBe(12);
    expect(query.select).toHaveBeenCalledWith("id", { count: "exact", head: true });
    expect(query.eq).toHaveBeenCalledWith("workspace_id", workspaceId);
  });
  it("convierte null en cero", async () => {
    result.count = null;
    setup();
    await expect(inboxService.countInboxItems({ workspaceId })).resolves.toBe(0);
  });
  it("mapea los errores del servicio", async () => {
    result.error = { code: "PGRST205" };
    setup();
    await expect(inboxService.countInboxItems({ workspaceId })).rejects.toMatchObject({ code: "database_not_ready" });
  });
  it("rechaza un workspaceId que no es UUID", async () => {
    await expect(inboxService.countInboxItems({ workspaceId: "invalid" })).rejects.toThrow();
    expect(mocked.from).not.toHaveBeenCalled();
  });
});
