export type InboxSource="text"|"voice";
export interface InboxItem { id:string; workspace_id:string; content:string; source:InboxSource; created_at:string; }
export interface InboxCursor { createdAt:string; id:string; }
export interface InboxPageData { items:InboxItem[]; nextCursor:InboxCursor|null; }
