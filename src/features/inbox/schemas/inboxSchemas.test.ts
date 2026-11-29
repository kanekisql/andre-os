import { describe, expect, it } from "vitest";
import { createInboxItemSchema } from "@/features/inbox/schemas/inboxSchemas";
const workspaceId="123e4567-e89b-42d3-a456-426614174000";
describe("inbox schema",()=>{it("trims valid content",()=>expect(createInboxItemSchema.parse({workspaceId,content:"  idea ",source:"text"}).content).toBe("idea"));it("rejects blank content",()=>expect(createInboxItemSchema.safeParse({workspaceId,content:"  ",source:"text"}).success).toBe(false));it("rejects content over 2000 chars",()=>expect(createInboxItemSchema.safeParse({workspaceId,content:"x".repeat(2001),source:"text"}).success).toBe(false));});
