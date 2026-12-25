/* Compartir en vivo en un toque. El QR avanzado sigue disponible en Ajustes. */
(()=>{
"use strict";
const $=id=>document.getElementById(id),hub=()=>window.FutbolitoHub,transport=()=>window.FutbolitoLiveTransport;
const slug=hub().slug,key="futbolito_live_"+slug,prefKey="futbolito-live-prefs:"+slug,bindingKey="futbolito-live-binding:"+slug;
let prefs={hours:6,showProgress:true,keepFinal:true};
try{Object.assign(prefs,JSON.parse(localStorage.getItem(prefKey)||"{}"))}catch{}
if(!Number.isInteger(Number(prefs.hours))||prefs.hours<3||prefs.hours>24)prefs.hours=6;
let busy=false,record=null,phase="idle",minimized=false,verified=false,restored=false;
const read=()=>{try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}};
const binding=()=>{try{return JSON.parse(localStorage.getItem(bindingKey)||"null")}catch{return null}};
const saveRecord=()=>{if(record)localStorage.setItem(key,JSON.stringify(record))};
const match=()=>transport()?.matchKey()||"";
const fresh=r=>r&&r.status!=="revoked"&&(!r.expires_at||new Date(r.expires_at).getTime()>Date.now());
const associated=(r,m)=>r?.match===m||(binding()?.id===r?.id&&binding()?.match===m);
const published=r=>fresh(r)&&["live","finished"].includes(r.status);
const link=()=>record?.token?location.origin+"/Marcador-futbolito/espectador/#partido="+record.token:"";
const current=()=>typeof state!=="undefined"&&typeof teamName==="function"&&state.awayName?.trim()&&state.awayName.trim()!=="Rival";
const pair=()=>current()?teamName()+" vs "+state.awayName:"";
const row=document.createElement("div");row.id="fvLiveRow";row.className="fv-live-row";
row.innerHTML='<span id="fvLiveNetwork" class="fv-live-network" role="status">En línea</span><div class="fv-live-anchor"><button type="button" id="fvLiveShare" class="fv-live-share" aria-expanded="false"><span aria-hidden="true">↗</span> <span id="fvLiveLabel">Compartir en vivo</span></button><section id="fvLivePop" class="fv-live-pop" hidden aria-label="Enlace listo"><div class="fv-live-pop-head"><strong id="fvLiveReadyTitle">Enlace listo</strong><button class="fv-live-close" id="fvLivePopClose" aria-label="Cerrar" type="button">×</button></div><p id="fvLivePair"></p><p class="fv-live-expiry" id="fvLiveExpiry"></p><button id="fvLiveWhatsApp" type="button">↗ WhatsApp</button><button id="fvLiveCopy" type="button">▢ Copiar enlace</button><button id="fvLiveQr" type="button">▦ Mostrar QR</button><button id="fvLiveView" type="button">◉ Vista espectador</button><p id="fvLiveCopyStatus" role="status"></p></section></div>';
const board=$("fvBoard");if(board)board.before(row);else document.querySelector(".app")?.prepend(row);
const sheet=document.createElement("section");sheet.className="fv-live-sheet";sheet.id="fvLiveProgress";sheet.hidden=true;sheet.setAttribute("aria-label","Progreso de transmisión");sheet.setAttribute("role","dialog");
sheet.innerHTML='<div class="fv-live-pop-head"><h2>Compartir en vivo</h2><button type="button" class="fv-live-close" id="fvLiveMinClose" aria-label="Minimizar">−</button></div><p class="fv-live-progress-title" id="fvLiveProgressTitle" role="status">Creando enlace…</p><ol class="fv-live-steps" id="fvLiveSteps"><li>Crear enlace</li><li>Activar transmisión</li><li>Verificar conexión</li></ol><p id="fvLiveError" role="alert" hidden></p><button class="fv-live-primary" type="button" id="fvLiveMinimize">Minimizar</button><button class="fv-live-primary" type="button" id="fvLiveRetry" hidden>Reintentar</button><button class="fv-live-secondary" type="button" id="fvLiveAdvanced" hidden>Administrar enlaces</button>';
document.body.append(sheet);
const qrDialog=document.createElement("dialog");qrDialog.id="fvLiveQrDialog";qrDialog.className="fv-dialog";
qrDialog.innerHTML='<div class="fv-dialog-head"><h2>QR del partido</h2><button type="button" id="fvLiveQrClose" aria-label="Cerrar">×</button></div><p id="fvLiveQrPair"></p><div class="fhub-qr" id="fvLiveQrCode"></div><a class="fhub-link" id="fvLiveQrUrl" target="_blank" rel="noopener"></a><button class="fv-primary" type="button" id="fvLiveQrCopy">Copiar enlace</button><p id="fvLiveQrStatus" role="status"></p>';
document.body.append(qrDialog);
function setPhase(next){
 phase=next;const b=$("fvLiveShare");b.dataset.state=next;
 $("fvLiveLabel").textContent=next==="busy"?"Activando…":next==="ready"?"En vivo":next==="finished"?"Resultado final":next==="reconnect"?"Reconectando…":next==="error"?"Reintentar en vivo":"Compartir en vivo";
 b.setAttribute("aria-label",next==="ready"?"Compartir enlace en vivo":$("fvLiveLabel").textContent);
}
function network(){
 const online=navigator.onLine;$("fvLiveNetwork").textContent=online?"En línea":"Sin conexión";$("fvLiveNetwork").classList.toggle("offline",!online);
 if(!online&&phase==="ready")setPhase("reconnect");
}
window.addEventListener("online",network);window.addEventListener("offline",network);network();
function closePop(){$("fvLivePop").hidden=true;$("fvLiveShare").setAttribute("aria-expanded","false")}
function openPop(){
 if(!verified||!published(record)||!link())return;
 $("fvLivePair").textContent=pair();$("fvLiveReadyTitle").textContent=record.status==="finished"?"Resultado final listo":"Enlace listo";
 $("fvLiveExpiry").textContent="Válido hasta "+new Date(record.expires_at).toLocaleString("es-CL",{timeZone:"America/Santiago",dateStyle:"short",timeStyle:"short"});
 $("fvLiveCopyStatus").textContent="";$("fvLivePop").hidden=false;$("fvLiveShare").setAttribute("aria-expanded","true");
}
function minimize(){minimized=true;sheet.hidden=true}
function step(n,label){
 $("fvLiveProgressTitle").textContent=label;
 [...$("fvLiveSteps").children].forEach((e,i)=>{e.dataset.step=i<n?"done":i===n?"active":"pending"});
}
function showError(error){
 verified=false;setPhase("error");$("fvLiveProgressTitle").textContent="No se pudo activar el enlace";
 $("fvLiveError").textContent=error.message||String(error);$("fvLiveError").hidden=false;
 $("fvLiveRetry").hidden=false;$("fvLiveAdvanced").hidden=false;
 $("fvLiveMinimize").textContent="Cerrar";if(!minimized)sheet.hidden=false;
}
async function rpc(client,name,params){const r=await client.rpc(name,params);if(r.error)throw Error(r.error.message||"El servicio no respondió.");return r.data}
async function verify(client){
 const v=await rpc(client,"get_public_match",{p_token:record.token});
 if(!v||!["live","finished"].includes(v.status)||!v.snapshot||
 v.snapshot.home_name!==String(teamName()).trim()||v.snapshot.away_name!==String(state.awayName).trim())
  throw Error("El enlace todavía no refleja este partido. Reintenta para verificarlo.");
 record.status=v.status;record.expires_at=v.expires_at||record.expires_at;saveRecord();verified=true;
 setPhase(record.status==="finished"?"finished":"ready");
}
async function auth(){
 const client=await hub().db(),club=await hub().getClub();
 const checks=await Promise.all([client.rpc("is_platform_admin"),client.rpc("is_club_manager",{p_club:club.id})]);
 if(!checks.some(x=>x.data===true))throw Error("Solo el encargado o administrador puede publicar enlaces.");
 return {client,club};
}
async function uploadHome(client,club,id){
 try{
  const local=localStorage.getItem("futbolito-default-home-logo:"+slug);
  if(!local||!/^data:image\/(png|jpeg|webp);base64,/.test(local))return null;
  const blob=await (await fetch(local)).blob();if(blob.size>1048576)return null;
  const ext=blob.type==="image/png"?"png":blob.type==="image/webp"?"webp":"jpg";
  const path=club.id+"/"+id+"/"+crypto.randomUUID()+"."+ext;
  const bucket=client.storage.from("futbolito-escudos"),result=await bucket.upload(path,blob,{upsert:false,contentType:blob.type});
  if(result.error)return null;
  return bucket.getPublicUrl(path).data.publicUrl;
 }catch{return null}
}
function assertMatch(m,allowFinished=false){
 if(!current()||match()!==m||(!allowFinished&&state.period===3))throw Error("El partido cambió o terminó. Revisa el marcador antes de publicar otro enlace.");
}
async function shareCurrent(){
 if(busy){minimized=false;sheet.hidden=false;return}
 if(verified&&published(record)&&associated(record,match())){if($("fvLivePop").hidden)openPop();else closePop();return}
 if(!transport()){showError(Error("La transmisión se está cargando. Intenta nuevamente."));return}
 if(!current()){alert("Primero prepara el partido y escribe el nombre del rival.");return}
 if(!navigator.onLine){alert("No hay conexión a internet. Conserva el marcador y vuelve a intentar.");return}
 state.localMatchId??=crypto.randomUUID();save();
 const m=match();restored=true;busy=true;verified=false;minimized=prefs.showProgress===false;closePop();setPhase("busy");
 sheet.hidden=minimized;$("fvLiveError").hidden=true;$("fvLiveRetry").hidden=true;$("fvLiveAdvanced").hidden=true;$("fvLiveMinimize").textContent="Minimizar";
 step(0,"Creando enlace…");
 try{
  const {client,club}=await auth();assertMatch(m,true);
  const entries=await rpc(client,"list_match_broadcasts",{p_club_id:club.id})||[],local=read();
  const active=entries.find(x=>x.status==="live"&&fresh(x));
  const same=entries.find(x=>x.id===local?.id&&fresh(x)&&associated(local,m)&&local.token);
  if(active&&(!same||same.id!==active.id))throw Error("Ya hay otro enlace activo para este club. No se reemplazará automáticamente; revísalo en Administrar enlaces.");
  record=same?{...same,token:local.token,match:m}:null;
  if(record?.status==="finished"){
   step(2,"Verificando resultado final…");await verify(client);sheet.hidden=true;if(!minimized)openPop();return;
  }
  if(!record){
   assertMatch(m);
   const title=[state.matchContext?.competitionName,state.matchContext?.round,pair()].filter(Boolean).join(" · ").slice(0,100);
   const n=Number(prefs.hours)||6;
   const result=await rpc(client,"create_match_broadcast",{p_club_id:club.id,p_title:title,p_hours:n});
   if(!result?.id||!result?.token)throw Error("El servidor no devolvió el enlace.");
   record={...result,title,match:m,access_hours:n};saveRecord();
   const logo=await uploadHome(client,club,record.id);
   if(logo){
    try{await rpc(client,"update_match_appearance",{p_id:record.id,p_title:title,p_home_logo_url:logo,p_away_logo_url:null});record.home_logo_url=logo;saveRecord()}catch{/* El escudo es opcional; no se bloquea el marcador. */}
   }
  }
  if(record.status==="draft"){
   step(1,"Activando transmisión…");assertMatch(m);
   const v=await rpc(client,"publish_match_broadcast",{p_id:record.id,p_hours:Number(record.access_hours)||Number(prefs.hours)||6});
   Object.assign(record,v);saveRecord();
  }
  step(2,"Verificando conexión…");assertMatch(m,true);
  await transport().start(record.id,m);
  await verify(client);sheet.hidden=true;if(!minimized)openPop();
 }catch(e){showError(e)}
 finally{busy=false}
}
function openAdvanced(){
 minimize();closePop();const d=$("fHubQr");if(d&&!d.open){d.showModal();window.FutbolitoQr?.mount()}
}
async function copy(statusId){
 if(!link()||!verified)return;
 try{await navigator.clipboard.writeText(link());$(statusId).textContent="✓ Enlace copiado";}
 catch{$(statusId).textContent=link();$(statusId).style.overflowWrap="anywhere"}
}
$("fvLiveShare").onclick=()=>{if(phase==="error"&&sheet.hidden){minimized=false;sheet.hidden=false;return}shareCurrent()};$("fvLiveMinClose").onclick=minimize;$("fvLiveMinimize").onclick=minimize;$("fvLiveRetry").onclick=shareCurrent;
$("fvLiveAdvanced").onclick=openAdvanced;$("fvLivePopClose").onclick=closePop;
$("fvLiveCopy").onclick=()=>copy("fvLiveCopyStatus");$("fvLiveQrCopy").onclick=()=>copy("fvLiveQrStatus");
$("fvLiveWhatsApp").onclick=()=>{if(verified&&link())window.open("https://wa.me/?text="+encodeURIComponent("Sigue "+pair()+" en vivo: "+link()),"_blank","noopener")};
$("fvLiveView").onclick=()=>{if(verified&&link())window.open(link(),"_blank","noopener")};
$("fvLiveQr").onclick=async()=>{
 if(!verified||!link())return;
 $("fvLiveQrPair").textContent=pair();$("fvLiveQrUrl").textContent=link();$("fvLiveQrUrl").href=link();$("fvLiveQrStatus").textContent="";
 closePop();qrDialog.showModal();await window.FutbolitoQr?.renderCode($("fvLiveQrCode"),link());
};
$("fvLiveQrClose").onclick=()=>qrDialog.close();
document.addEventListener("click",e=>{if(!$("fvLivePop").hidden&&!e.target.closest(".fv-live-anchor"))closePop()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!sheet.hidden)minimize()});
function invalidate(){
 if(record&&!associated(record,match())){verified=false;record=null;closePop();if(!busy)setPhase("idle")}
 if(record&&!fresh(record)){verified=false;closePop();if(!busy)setPhase("idle")}
}
window.addEventListener("futbolito:live-sync",e=>{
 const d=e.detail;if(!record||d.id!==record.id||!associated(record,d.match))return;
 if(d.status==="finished"){record.status="finished";saveRecord();if(!busy&&verified)setPhase("finished")}
 else if(d.status==="revoked"){record.status="revoked";saveRecord();verified=false;closePop();setPhase("idle")}
 else if(d.status==="error"){if(!busy&&verified)setPhase("reconnect")}
 else if(d.status==="live"&&!busy&&verified)setPhase("ready");
});
window.addEventListener("futbolito:live-revoked",e=>{if(record?.id===e.detail?.id){record.status="revoked";saveRecord();verified=false;closePop();setPhase("idle")}});
window.addEventListener("futbolito:live-renewed",e=>{if(record?.id===e.detail?.id){record=read();verified=false;closePop();setPhase("reconnect")}});
async function restore(){
 if(restored||busy||!document.documentElement.classList.contains("futbolito-unlocked")||!transport())return;
 restored=true;const local=read();if(!current()||!published(local)||!associated(local,match())||!local.token)return;
 record=local;try{
  if(local.status==="live")await transport().start(local.id,match());
  await verify(await hub().db());
 }catch{verified=false;setPhase("reconnect")}
}
setInterval(()=>{invalidate();restore();if(phase==="ready"&&transport()?.info().bound&&Date.now()-transport().info().lastSynced>18000)setPhase("reconnect")},1800);
window.FutbolitoLiveShare={shareCurrent,prefs:()=>({...prefs}),savePrefs(next){prefs={...prefs,...next};localStorage.setItem(prefKey,JSON.stringify(prefs))},openAdvanced,preview(){window.open(verified&&published(record)?link():"/Marcador-futbolito/espectador/?demo=1","_blank","noopener")}};
})();
