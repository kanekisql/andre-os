import { useInfiniteQuery } from "@tanstack/react-query";
import { inboxService } from "@/features/inbox/services/inboxService";
import { INBOX_PAGE_SIZE } from "@/features/inbox/constants";
export function useInboxItems(workspaceId:string){return useInfiniteQuery({queryKey:["inbox",workspaceId],queryFn:({pageParam})=>inboxService.listInboxItems({workspaceId,limit:INBOX_PAGE_SIZE,cursor:pageParam}),enabled:Boolean(workspaceId),initialPageParam:undefined as {createdAt:string;id:string}|undefined,getNextPageParam:(last)=>last.nextCursor??undefined,staleTime:30_000});}
