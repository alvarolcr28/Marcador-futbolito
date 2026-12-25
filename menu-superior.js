/* Compartir unificado, ajustes y punto de integración con campeonatos. */
(async()=>{
"use strict";
const $=id=>document.getElementById(id);
const originalButton=$("shareBtn"),top=document.querySelector(".top-actions");
if(!originalButton||!top)return;
try{
 const res=await fetch("/Marcador-futbolito/menu-superior.html?v=20261225a",{cache:"no-cache"});
 if(!res.ok)throw Error("No fue posible cargar los nuevos menús.");
 const tpl=document.createElement("template");tpl.innerHTML=await res.text();
 document.body.appendChild(tpl.content);
 const originalSummary=originalButton.onclick;
 let dbPromise=null;
 const slug=document.documentElement.dataset.club||"mala-clase";
 const storageKey="futbolito-prefs-v2:"+slug;
 let prefs={showYellowPopup:true,resetFouls:true,showAdditional:true,timeAlert:true};
 try{Object.assign(prefs,JSON.parse(localStorage.getItem(storageKey)||"null")||{})}catch{}
 const persist=()=>localStorage.setItem(storageKey,JSON.stringify(prefs));
 const db=()=>dbPromise||(dbPromise=import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.0/+esm").then(m=>m.createClient(
 "https://cpqvrmorbwrrorrsobgj.supabase.co","sb_publishable_KDivcfl1sf6CumXuMhi77w_k-01gmD4",
 {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}
 )));
 async function getClub(){
  const client=await db();
  const u=await client.auth.getUser();
  if(u.error||!u.data?.user)throw Error("Primero inicia sesión.");
  const r=await client.from("clubs").select("id,slug,name").eq("slug",slug).maybeSingle();
  if(r.error||!r.data)throw Error("No tienes permisos para este club.");
  return r.data;
 }
 window.FutbolitoHub={db,slug,getClub,prefs:()=>({...prefs}),setRules(r){if(typeof r.showYellowPopup==="boolean")prefs.showYellowPopup=r.showYellowPopup;if(typeof r.resetFouls==="boolean")prefs.resetFouls=r.resetFouls;persist();},
  notify:message=>{const e=$("hubQrStatus");if(e)e.textContent=message;}};

 async function loadExtension(path){
  await new Promise((resolve,reject)=>{
   const script=document.createElement("script");
   script.src="/Marcador-futbolito/"+path+"?v="+(["menu-qr.js","menu-live.js"].includes(path)?"20261225a":path==="menu-torneos.js"?"20261224b":"20261224");
   script.onload=resolve;
   script.onerror=()=>reject(Error("No se pudo cargar "+path));
   document.body.appendChild(script);
  });
 }
 // Los controles del menú son dinámicos. Cargar sus módulos solo DESPUÉS
 // de insertar los diálogos; antes no existen los botones QR ni torneos.
 await loadExtension("menu-qr.js");
 await loadExtension("menu-live.js");
 await loadExtension("menu-torneos.js");
 window.FutbolitoTorneos?.checkRole().catch(()=>{});
  await loadExtension("registro-jugadores.js");
 await loadExtension("editor-foto.js");
 await loadExtension("publicacion-mvp.js");
  await loadExtension("publicacion-redes.js");
  await loadExtension("publicacion-prepartido.js");
  if(slug==="mala-clase")await loadExtension("cambio-plantel.js");
 function closeOn(dialog,button){
  $(button).addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close()});
 }
 const share=$("fHubShare"),social=$("fHubSocial"),settings=$("fHubSettings"),qr=$("fHubQr"),summary=$("fHubSummaryPreview");
 closeOn(share,"hubShareClose");closeOn(social,"hubSocialClose");closeOn(settings,"hubSettingsClose");closeOn(qr,"hubQrClose");
 closeOn(summary,"hubSummaryClose");
 const gear=document.createElement("button");
 gear.id="fHubSettingsButton";gear.type="button";gear.className="iconbtn";
 gear.textContent="⚙";gear.title="Ajustes";gear.setAttribute("aria-label","Abrir ajustes");
 top.insertBefore(gear,originalButton);
 originalButton.id="fHubShareButton";originalButton.innerHTML="<svg aria-hidden=\"true\" viewBox=\"0 0 24 24\" width=\"23\" height=\"23\" fill=\"none\"\n stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\" style=\"display:block;margin:auto\">\n <rect x=\"4.5\" y=\"9.5\" width=\"15\" height=\"12\" rx=\"2.4\"></rect>\n <path d=\"M12 15V2.5M7.6 6.9 12 2.5l4.4 4.4\"></path>\n </svg>";
 originalButton.title="Compartir";originalButton.setAttribute("aria-label","Compartir partido");
 originalButton.onclick=null;
 originalButton.addEventListener("click",()=>share.showModal());
 gear.addEventListener("click",()=>{
  reflect();
  moveOriginalSettings();
  settings.showModal();
 });
 // El resumen solo ocupa pantalla después de pulsar Compartir.
 let summaryIsExample=false;
 function matchHasData(){
  return typeof state!=="undefined"&&(state.running||state.elapsed>0||state.period>1||
   state.goals?.length||state.cards?.length||state.redCards?.length||
   state.scores?.some(x=>x>0)||state.totalFouls?.some(x=>x>0));
 }
 function updateSummaryPreview(){
  const hasData=matchHasData();
  $("hubSummaryLabel").textContent=summaryIsExample?
   "Ejemplo ficticio: estos números NO pertenecen a un partido real.":
   (hasData?"Mensaje con los registros reales del partido.":"Aún no hay partido registrado. Puedes revisar un ejemplo ficticio.");
  $("hubSummaryText").textContent=summaryIsExample?
   (typeof formatMatchSummary==="function"&&typeof exampleMatch!=="undefined"?formatMatchSummary(exampleMatch):"Ejemplo no disponible."):
   (typeof currentSummary==="function"?currentSummary():"Resumen no disponible.");
  $("hubSendSummary").disabled=summaryIsExample||!hasData;
  $("hubViewActual").classList.toggle("primary",!summaryIsExample);
  $("hubViewExample").classList.toggle("primary",summaryIsExample);
 }
 $("hubSummary").addEventListener("click",()=>{
  share.close();summaryIsExample=!matchHasData();
  updateSummaryPreview();summary.showModal();
 });
 $("hubViewActual").addEventListener("click",()=>{summaryIsExample=false;updateSummaryPreview()});
 $("hubViewExample").addEventListener("click",()=>{summaryIsExample=true;updateSummaryPreview()});
 $("hubCopySummary").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText($("hubSummaryText").textContent);$("hubCopySummary").textContent="✓ Copiado";setTimeout(()=>$("hubCopySummary").textContent="Copiar texto",1500)}
  catch(e){alert("Selecciona el texto de la vista previa para copiarlo.");}
 });
 $("hubSendSummary").addEventListener("click",()=>{
  if(summaryIsExample||!matchHasData())return;
  summary.close();
  if(typeof originalSummary==="function")originalSummary.call(originalButton);
  else if(typeof currentSummary==="function")window.open("https://wa.me/?text="+encodeURIComponent(currentSummary()),"_blank","noopener");
 });
 $("hubPhoto").addEventListener("click",()=>{
  share.close();social.showModal();
 });
 $("hubSocialResult").addEventListener("click",()=>{
  social.close();
  const button=$("openInstagramPost");
  if(button)button.click();
  else alert("No se cargó el generador de imagen para redes.");
 });
 $("hubQr").addEventListener("click",()=>{
  share.close();window.FutbolitoLiveShare?.shareCurrent();
 });
 // El escudo corresponde al club, no al rival: TC y +30 comparten insignia.
 const defaultHomeLogoKey="futbolito-default-home-logo:"+slug;
 const brand=document.querySelector("header.top .brand");
 const logoPreview=document.createElement("img");
 logoPreview.alt="Escudo del club";
 logoPreview.id="fHubClubCrest";
 logoPreview.style.cssText="display:none;width:34px;height:34px;object-fit:contain;vertical-align:middle;margin-right:7px";
 if(brand)brand.prepend(logoPreview);
 function refreshDefaultLogo(){
  const currentLogo=localStorage.getItem(defaultHomeLogoKey);
  if(currentLogo){logoPreview.src=currentLogo;logoPreview.style.display="inline-block";}
  else{logoPreview.removeAttribute("src");logoPreview.style.display="none";}
  $("hubDefaultLogoStatus").textContent=currentLogo?
   "✓ Escudo guardado en este dispositivo. Se utilizará arriba, en QR y en publicaciones de prepartido.":
   "Todavía no se ha guardado un escudo para este club.";
 }
 const defaultLogoField=$("hubDefaultLogo");
 defaultLogoField.addEventListener("change",async()=>{
  const file=defaultLogoField.files?.[0];if(!file)return;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>1048576){
   alert("Selecciona PNG, JPG o WebP de 1 MB o menos.");defaultLogoField.value="";return;
  }
  try{
   const data=await new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error("No se pudo leer la imagen."));reader.readAsDataURL(file);
   });
   localStorage.setItem(defaultHomeLogoKey,String(data));refreshDefaultLogo();
  }catch(e){alert("No se pudo guardar el escudo en este dispositivo.");}
  defaultLogoField.value="";
 });
 $("hubRemoveDefaultLogo").addEventListener("click",()=>{
  localStorage.removeItem(defaultHomeLogoKey);defaultLogoField.value="";refreshDefaultLogo();
 });
 refreshDefaultLogo();
 function reflect(){
  $("hubYellowPopup").checked=prefs.showYellowPopup!==false;
  $("hubResetFouls").checked=prefs.resetFouls!==false;
  $("hubAdditional").checked=prefs.showAdditional!==false;
  $("hubTimeAlert").checked=prefs.timeAlert!==false;
  const live=window.FutbolitoLiveShare?.prefs()||{hours:6,showProgress:true,keepFinal:true};
  $("hubLiveHours").value=live.hours;$("hubLiveProgress").checked=live.showProgress!==false;$("hubLiveFinal").checked=live.keepFinal!==false;
  const ui=window.FutbolitoUI?.prefs();
  $("hubYellowMinutes").value=(ui?.yellowSeconds||120)/60;
  $("hubMode").value=ui?.mode||"dt";$("hubAppearance").value=ui?.appearance||"auto";
  const active=window.FutbolitoUI?.hasActivity()&&state.period!==3;
  $("hubYellowMinutes").disabled=Boolean(active);$("hubResetFouls").disabled=Boolean(active);$("halfMinutes").disabled=Boolean(active);
 }
 function moveOriginalSettings(){
  const duration=document.querySelector(".duration-setup");
  if(duration&&duration.parentNode!==$("hubDuration"))$("hubDuration").appendChild(duration);
  const config=document.querySelector("details.config-fold > section.panel");
  if(config){
   const setup=config.querySelector(".setup");
   if(setup&&setup.parentNode!==$("hubTeams"))$("hubTeams").appendChild(setup);
   const manage=config.querySelector(".roster-tools");
   if(manage&&manage.parentNode!==$("hubTeams"))$("hubTeams").appendChild(manage);
  }
  const theme=$("themeEditor");
  if(theme&&theme.parentNode!==$("hubTheme"))$("hubTheme").appendChild(theme);
  const old=document.querySelector("details.config-fold");
  if(old)old.hidden=true;
 }
 const tabs=[["hubTabGame","hubGame"],["hubTabLook","hubLook"],["hubTabComp","hubCompetition"],["hubTabLive","hubLive"]];
 for(const [button,panel] of tabs){
  $(button).addEventListener("click",()=>{
   tabs.forEach(([b,p])=>{$(b).setAttribute("aria-selected",String(b===button));$(p).hidden=p!==panel});
   moveOriginalSettings();
   if(panel==="hubCompetition"){
    if(window.FutbolitoTorneos?.mount)window.FutbolitoTorneos.mount($("hubCompetitionContents"));
    else $("hubCompetitionContents").textContent="Cargando módulo de campeonatos…";
   }
  });
 }
 reflect();moveOriginalSettings();
 const checkAfterAuth=()=>{if(document.documentElement.classList.contains("futbolito-unlocked"))window.FutbolitoTorneos?.checkRole().catch(()=>{})};
 new MutationObserver(checkAfterAuth).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});checkAfterAuth();
 $("hubSaveGame").addEventListener("click",()=>{
  const minutes=Number($("hubYellowMinutes").value);
  if(!Number.isFinite(minutes)||minutes<0.5||minutes>30){alert("Ingresa una duración entre 0,5 y 30 minutos.");return;}
  window.FutbolitoUI?.applySettings({yellowSeconds:Math.round(minutes*60),mode:$("hubMode").value,appearance:$("hubAppearance").value});
  prefs.showYellowPopup=$("hubYellowPopup").checked;
  prefs.resetFouls=$("hubResetFouls").checked;
  prefs.showAdditional=$("hubAdditional").checked;prefs.timeAlert=$("hubTimeAlert").checked;
  persist();
  if(typeof renderSanctionBubbles==="function")renderSanctionBubbles();
  window.FutbolitoUI?.refresh();
  settings.close();
 });
 $("hubLiveLess").onclick=()=>{$("hubLiveHours").value=Math.max(3,Number($("hubLiveHours").value||6)-1)};
 $("hubLiveMore").onclick=()=>{$("hubLiveHours").value=Math.min(24,Number($("hubLiveHours").value||6)+1)};
 $("hubSaveLive").onclick=()=>{
  const hours=Number($("hubLiveHours").value);
  if(!Number.isInteger(hours)||hours<3||hours>24){alert("La vigencia debe ser entre 3 y 24 horas.");return}
  window.FutbolitoLiveShare?.savePrefs({hours,showProgress:$("hubLiveProgress").checked,keepFinal:$("hubLiveFinal").checked});settings.close();
 };
 $("hubLiveManage").onclick=()=>{settings.close();window.FutbolitoLiveShare?.openAdvanced()};
 $("hubLivePreview").onclick=()=>window.FutbolitoLiveShare?.preview();
 if(typeof renderSanctionBubbles==="function"){
  const previousRender=renderSanctionBubbles;
  renderSanctionBubbles=function(...args){
   if(prefs.showYellowPopup===false){const root=$("yellowFloats");if(root)root.hidden=true;return;}
   return previousRender.apply(this,args);
  };
  renderSanctionBubbles();
 }
 const periodBtn=$("periodBtn");
 if(periodBtn&&typeof periodBtn.onclick==="function"){
  const previousPeriod=periodBtn.onclick;
  periodBtn.onclick=function(...args){
   const firstHalf=typeof state!=="undefined"&&state.period===1
    ?[...state.periodFouls]:null;
   const result=previousPeriod.apply(this,args);
   if(firstHalf&&state.period===2){
    state.firstHalfFouls=firstHalf;
    if(prefs.resetFouls===false)state.periodFouls=[...firstHalf];
    render();
   }
   return result;
  };
 }
}catch(e){console.error("No se pudo iniciar la nueva interfaz Futbolito",e);}
})();
