import { useCallback, useId, useState } from "react";
import { Lightbulb, Mic, MicOff } from "lucide-react";
import { Button, Card, CardHeader, FormError } from "@/components/ui";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import { cn } from "@/lib/cn";
import { useProfile } from "@/features/profile/hooks/useProfile";
import { useCreateInboxItem } from "@/features/inbox/hooks/useCreateInboxItem";
import { useInboxItems } from "@/features/inbox/hooks/useInboxItems";
import { mapSupabaseError } from "@/lib/errors/mapSupabaseError";
export function CaptureIdeaCard() {
  const fieldId = useId(); const profile=useProfile(); const workspaceId=profile.data?.default_workspace_id??""; const create=useCreateInboxItem(workspaceId); const inbox=useInboxItems(workspaceId);
  const [text,setText]=useState("");const [source,setSource]=useState<"text"|"voice">("text");const [saved,setSaved]=useState(false);const [saveError,setSaveError]=useState("");
  const appendText = useCallback((fragment: string) => { if (!fragment) return; setText((current) => (current ? `${current.trimEnd()} ${fragment}` : fragment));setSource("voice"); }, []);
  const { supported, listening, interim, error, start, stop } = useSpeechRecognition(appendText);
  async function save(){setSaved(false);setSaveError("");if(!workspaceId){setSaveError("Tu perfil aún no tiene un espacio asignado para guardar ideas.");return;}try{await create.mutateAsync({workspaceId,content:text,source});setText("");setSource("text");setSaved(true);}catch(err){setSaveError(mapSupabaseError(err).message);}}
  return <Card><CardHeader title="Capturar una idea" icon={Lightbulb}/><label htmlFor={fieldId} className="sr-only">Idea o pendiente</label><textarea id={fieldId} value={text} maxLength={2000} onChange={event=>{setText(event.target.value);setSaved(false);}} rows={4} placeholder="Escribe o dicta: «El sábado debo publicar los perfumes y estudiar francés»" className="w-full resize-none rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink placeholder:text-muted/70 focus:border-brand/60 focus:outline-none"/>
  {listening&&interim?<p className="mt-2 text-xs italic text-muted" aria-live="polite">{interim}</p>:null}{error?<p className="mt-2 text-xs text-danger" role="alert">{error}</p>:null}{saveError&&<div className="mt-2"><FormError>{saveError}</FormError></div>}{saved&&<p className="mt-2 text-sm text-success" role="status">Guardado en tu bandeja.</p>}
  <div className="mt-3 flex flex-wrap items-center gap-2">{supported?<Button variant="secondary" onClick={listening?stop:start} aria-pressed={listening} className={cn(listening&&"border-danger/50 text-danger")}>{listening?<MicOff className="size-4" aria-hidden/>:<Mic className="size-4" aria-hidden/>}{listening?"Detener":"Dictar"}</Button>:null}<Button variant="ghost" onClick={()=>{setText("");setSource("text");}} disabled={text.length===0}>Limpiar</Button><Button className="ml-auto" disabled={!text.trim()||create.isPending||profile.isPending||!workspaceId} title={!workspaceId?"Tu perfil aún no tiene un espacio asignado":"Guardar en la bandeja"} onClick={()=>void save()}>{create.isPending?"Guardando…":"Guardar"}</Button></div>
  {!workspaceId&&!profile.isPending?<p className="mt-3 text-[11px] leading-relaxed text-muted">No se puede guardar porque tu perfil todavía no tiene un espacio asignado.</p>:<p className="mt-3 text-[11px] leading-relaxed text-muted">{supported?"El dictado lo procesa el reconocimiento de voz de tu navegador; esta app no graba ni envía audio.":"Tu navegador no soporta dictado por voz: usa el teclado."}</p>}
  {inbox.data?.pages[0]?.items.length?<section className="mt-4 border-t border-line pt-3"><h3 className="text-xs font-semibold text-muted">Ideas recientes</h3><ul className="mt-2 grid gap-2">{inbox.data.pages[0].items.slice(0,3).map(item=><li key={item.id} className="truncate text-xs text-ink">{item.content}</li>)}</ul></section>:null}</Card>;
}
