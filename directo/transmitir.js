import{createClient}from"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.0/+esm";
(()=>{
"use strict";
const db=createClient("https://cpqvrmorbwrrorrsobgj.supabase.co","sb_publishable_KDivcfl1sf6CumXuMhi77w_k-01gmD4",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const slug=document.documentElement.dataset.club||"mala-clase";
let clubId=null,liveId=null,activeSince=0,checking=false,sending=false,started=false;
let seen=new Set(),pending=[],lastServerCheck=0,consecutiveErrors=0,lastSynced=0,revision=0,lastError="";
const bindingKey="futbolito-live-binding:"+slug;
const matchKey=()=>JSON.stringify([state.homeTeam,state.awayName,state.matchContext?.fixtureId||null,state.localMatchId||null]);
function loadBinding(){try{return JSON.parse(localStorage.getItem(bindingKey)||"null")}catch{return null}}
function bound(){const b=loadBinding();return liveId&&b?.id===liveId&&b?.match===matchKey()}
function bindLive(allowFinished=false){
 if(!liveId||!matchReady()||(!allowFinished&&state.period===3)||state.awayName==="Rival")return false;
 state.localMatchId??=crypto.randomUUID();save();
 localStorage.setItem(bindingKey,JSON.stringify({id:liveId,match:matchKey()}));
 try{seen=new Set(JSON.parse(localStorage.getItem("fv-live-events:"+liveId)||"[]"))}catch{seen=new Set()}
 pending=[];lastSynced=0;lastError="";
 indicator.textContent="◌ Conectando…";return true;
}

const head=document.querySelector(".top-actions");
const share=document.createElement("button");
share.type="button";share.className="iconbtn";share.id="publishMatchQr";
share.textContent="📱 QR";share.title="Preparar o compartir transmisión en vivo";
share.setAttribute("aria-label","Gestionar el QR público del partido");
share.style.cssText="font:800 12px system-ui;min-width:49px;border:1px solid #9d7be2;background:#39234f;color:white";
share.hidden=true;share.addEventListener("click",()=>location.assign("/Marcador-futbolito/directo/"));
head?.append(share);
const indicator=document.createElement("span");
indicator.id="liveMatchIndicator";indicator.hidden=true;
indicator.style.cssText="font:850 11px system-ui;border:1px solid #3d9d7e;background:#173e31;color:#9debd0;border-radius:8px;padding:7px 8px";
indicator.textContent="◌ Sincronizando";
head?.append(indicator);
indicator.setAttribute("role","status");
const connect=document.createElement("button");connect.id="fvLegacyConnect";connect.type="button";connect.className="iconbtn";connect.hidden=true;connect.textContent="Conectar vivo";head?.append(connect);
connect.onclick=()=>{if(!confirm("¿Vincular el enlace activo de este club a "+teamName()+" vs "+state.awayName+"? Comprueba que este dispositivo es el único que está llevando el marcador."))return;if(bindLive()){connect.hidden=true;transmit()}else alert("Prepara el partido con un rival antes de conectar.")};
window.addEventListener("futbolito:live-published",e=>{if(e.detail?.id)startLive(e.detail.id).catch(()=>detect())});
window.addEventListener("futbolito:live-revoked",e=>{if(e.detail?.id===liveId){revision++;liveId=null;pending=[];indicator.hidden=true;connect.hidden=true;localStorage.removeItem(bindingKey)}});
function notifySync(id,status,error=""){
 window.dispatchEvent(new CustomEvent("futbolito:live-sync",{detail:{id,status,error,match:matchKey()}}));
}
async function startLive(id,expectedMatch=null){
 if(!id||!matchReady()||(expectedMatch&&matchKey()!==expectedMatch))throw Error("El partido cambió; revisa el enlace antes de transmitir.");
 revision++;
 if(id!==liveId||!bound()){
  liveId=id;
  if(!bindLive(Boolean(expectedMatch)))throw Error("Prepara el partido y registra el rival antes de transmitir.");
 }
 // Wait for an older request instead of dropping the first snapshot.
 for(let i=0;sending&&i<50;i++)await new Promise(r=>setTimeout(r,100));
 if(liveId!==id||!bound())throw Error("El enlace o el partido cambió mientras se conectaba.");
 if(!await transmit())throw Error(lastError||"No se pudo sincronizar el marcador. Vuelve a intentar.");
 return true;
}
window.FutbolitoLiveTransport={start:startLive,matchKey,info:()=>({id:liveId,bound:Boolean(bound()),lastSynced,error:lastError})};
window.addEventListener("futbolito:squad-changed",()=>{lastSynced=0;detect()});
function unlocked(){return document.documentElement.classList.contains("futbolito-unlocked");}
function matchReady(){return unlocked()&&typeof state!=="undefined"&&typeof teamName==="function"&&
 Array.isArray(state.scores)&&Array.isArray(state.cards);}
function eventRows(){
 if(!matchReady())return [];
 const all=[];
 for(let i=0;i<(state.goals||[]).length;i++){
  const g=state.goals[i];
  const key="goal:"+String(g.createdAt||"")+":"+(g.team||"")+":"+g.elapsedAt;
  all.push({key,createdAt:g.createdAt||0,type:"goal",team:g.team==="away"?"away":"home",
   player:g.team==="home"?(g.scorer||""):"",period:g.period||1,
   minute:Math.max(1,Math.ceil(Number(g.elapsedAt||0)/60))});
 }
 for(const [type,arr] of [["yellow",state.cards||[]],["red",state.redCards||[]]]){
  for(let i=0;i<arr.length;i++){
   const c=arr[i];
   const key=type+":"+String(c.createdAt||"")+":"+c.team+":"+String(c.player||"").slice(0,80)+":"+String(c.period||1);
   all.push({key,createdAt:c.createdAt||0,type,team:c.team==="away"?"away":"home",
    player:String(c.player||""),period:c.period||1,
    minute:c.minute||Math.max(1,Math.ceil(Number(c.matchElapsed||0)/60))});
  }
 }
 return all.sort((a,b)=>a.createdAt-b.createdAt);
}
function snapshot(){
 return {
  home_name:String(teamName()||"Local"),
  away_name:String((document.getElementById("awayName")?.value||state.awayName||"Rival").trim()||"Rival"),
  scores:[Number(state.scores[0])||0,Number(state.scores[1])||0],
  period_fouls:[Number(state.periodFouls?.[0])||0,Number(state.periodFouls?.[1])||0],
  yellow_cards:[
   state.cards.filter(c=>c.team==="home").length,
   state.cards.filter(c=>c.team==="away").length
  ],
  red_cards:[
   (state.redCards||[]).filter(c=>c.team==="home").length,
   (state.redCards||[]).filter(c=>c.team==="away").length
  ],
  period:Number(state.period)||1,
  elapsed:Math.max(0,Math.floor(Number(state.elapsed)||0)),
  half_minutes:Number(document.getElementById("halfMinutes")?.value||state.halfMinutes||25),
  running:Boolean(state.running)
 };
}
async function detect(){
 if(checking||!unlocked())return;checking=true;const version=revision;
 try{
  const {data:{user}}=await db.auth.getUser();
  if(!user)return;
  if(!clubId){
   const {data,error}=await db.from("clubs").select("id,slug").eq("slug",slug).maybeSingle();
   if(error||!data?.id)return;
   clubId=data.id;
   const [admin,manager]=await Promise.all([
    db.rpc("is_platform_admin"),
    db.rpc("is_club_manager",{p_club:clubId})
   ]);
   share.hidden=!(admin.data===true||manager.data===true);
  }
  const {data,error}=await db.rpc("get_active_match_for_operator",{p_club_id:clubId});
  if(error)throw error;
  if(version!==revision)return;
  const newid=data?.id||null;
  if(newid!==liveId){
    liveId=newid;activeSince=Date.now();
    try{seen=new Set(JSON.parse(localStorage.getItem("fv-live-events:"+newid)||"[]"))}catch{seen=new Set()}
    pending=[];lastSynced=0;
  }
  indicator.hidden=!liveId;
  connect.hidden=!liveId||bound();
  if(liveId)indicator.textContent=!bound()?"Enlace sin vincular":lastSynced&&Date.now()-lastSynced<10000?"● En vivo":"◌ Sincronizando";
  else indicator.textContent="";
 }catch(e){
  consecutiveErrors++;if(consecutiveErrors>3){indicator.textContent="⚠ Transmisión";indicator.hidden=false;}
 }finally{checking=false;lastServerCheck=Date.now();}
}
async function transmit(){
 if(sending||!liveId||!matchReady()||!bound())return false;
 const sendingId=liveId;
 sending=true;
 try{
  const snap=snapshot();
  const fresh=eventRows();
  for(const ev of fresh){
   if(!seen.has(ev.key)&&!pending.some(x=>x.key===ev.key))pending.push(ev);
  }
  pending=pending.filter(e=>fresh.some(x=>x.key===e.key));
  const candidate=pending[0]||null;
  // Enviar los eventos pendientes antes de marcar la transmisión como finalizada.
  if(snap.period===3&&pending.length>1){snap.period=2;snap.running=false;}
  const safeEvent=candidate?{
   type:candidate.type,team:candidate.team,period:candidate.period,
   minute:candidate.minute,player:candidate.player
  }:null;
  const {data,error}=await db.rpc("sync_match_broadcast",{
   p_id:sendingId,p_snapshot:snap,
   p_event:safeEvent,p_event_key:candidate?.key||null
  });
  if(error)throw error;
  if(sendingId!==liveId)return false;
  if(candidate){pending.shift();seen.add(candidate.key);try{localStorage.setItem("fv-live-events:"+sendingId,JSON.stringify([...seen]))}catch{}}
  lastSynced=Date.now();connect.hidden=true;
  indicator.hidden=false;indicator.textContent="● En vivo";
  consecutiveErrors=0;lastError="";
  notifySync(sendingId,data?.status||"live");
  if(data?.status==="finished"){
   if(window.FutbolitoLiveShare?.prefs().keepFinal===false){
    const closed=await db.rpc("revoke_match_broadcast",{p_id:sendingId});
    if(closed.error)notifySync(sendingId,"finished","Resultado final disponible: no se pudo cerrar el enlace automáticamente.");
    else notifySync(sendingId,"revoked");
   }
   liveId=null;indicator.hidden=true;connect.hidden=true;pending=[];localStorage.removeItem(bindingKey);
  }
  return true;
 }catch(e){
  lastError=e.message||"Sin conexión con el marcador en vivo";
  notifySync(sendingId,"error",lastError);
  consecutiveErrors++;
  if(consecutiveErrors>=3){
   indicator.hidden=false;indicator.textContent="⚠ Transmisión";
  }
  if(/vence|vencido|no está publicado|permisos/i.test(e.message||"")){
   liveId=null;pending=[];indicator.hidden=true;
  }
  return false;
 }finally{sending=false;}
}
setInterval(()=>{if(unlocked()&&Date.now()-lastServerCheck>11500)detect()},4000);
setInterval(()=>{if(unlocked()){if(liveId&&!bound()){connect.hidden=false;indicator.textContent="Enlace sin vincular";}transmit()}},2300);
// Publica el cambio de tiempo y el pitazo final sin esperar al siguiente ciclo.
document.getElementById("periodBtn")?.addEventListener("click",()=>setTimeout(transmit,250));
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&unlocked()){detect().then(transmit)}});
window.addEventListener("online",()=>detect().then(transmit));
window.addEventListener("offline",()=>{if(liveId){indicator.hidden=false;indicator.textContent="Sin conexión"}});
setTimeout(detect,1200);
})();
