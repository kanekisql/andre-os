import { useMutation, useQueryClient } from "@tanstack/react-query";
import { inboxService } from "@/features/inbox/services/inboxService";
import type { InboxPageData } from "@/features/inbox/types";
import type { InfiniteData } from "@tanstack/react-query";
export function useDeleteInboxItem(workspaceId:string){const qc=useQueryClient();return useMutation({mutationFn:(id:string)=>inboxService.deleteInboxItem(id),onMutate:async(id)=>{const key=["inbox",workspaceId];await qc.cancelQueries({queryKey:key});const previous=qc.getQueryData<InfiniteData<InboxPageData>>(key);qc.setQueryData<InfiniteData<InboxPageData>>(key,old=>old?{...old,pages:old.pages.map(page=>({...page,items:page.items.filter(item=>item.id!==id)}))}:old);return {previous};},onError:(_error,_id,context)=>{if(context?.previous)qc.setQueryData(["inbox",workspaceId],context.previous);},onSettled:()=>qc.invalidateQueries({queryKey:["inbox",workspaceId]})});}
