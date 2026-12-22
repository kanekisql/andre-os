export interface CalendarEvent {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  eventDate: string;
  startTime: string | null;
  endTime: string | null;
  createdAt: string;
  updatedAt: string;
}
