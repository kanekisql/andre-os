export type InboxSource="text"|"voice";
export type WorkspaceKind="personal"|"shared";
export type WorkspaceRole="owner"|"admin"|"member"|"viewer";
export interface InboxItem { id:string; workspace_id:string; content:string; source:InboxSource; created_at:string; }
export interface InboxCursor { createdAt:string; id:string; }
export interface InboxPageData { items:InboxItem[]; nextCursor:InboxCursor|null; }
