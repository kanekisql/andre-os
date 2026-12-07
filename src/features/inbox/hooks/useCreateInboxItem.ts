import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import { inboxService } from "@/features/inbox/services/inboxService";
import type { CreateInboxItemInput } from "@/features/inbox/schemas/inboxSchemas";
import type { InboxPageData } from "@/features/inbox/types";
export function useCreateInboxItem(workspaceId:string){const qc=useQueryClient();return useMutation({mutationFn:(input:CreateInboxItemInput)=>inboxService.createInboxItem(input),onSuccess:(item)=>{qc.setQueryData<InfiniteData<InboxPageData>>(["inbox",workspaceId],old=>old?{...old,pages:old.pages.map((page,index)=>index===0?{...page,items:[item,...page.items]}:page)}:{pages:[{items:[item],nextCursor:null}],pageParams:[undefined]});qc.setQueryData<number>(["inbox-count",workspaceId],old=>old===undefined?undefined:old+1);void qc.invalidateQueries({queryKey:["inbox-count",workspaceId]});void qc.invalidateQueries({queryKey:["inbox",workspaceId]});}});}
