// Automated integration smoke test with a fake Supabase backend.
// No credentials, live club data, or production writes.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const base=path.resolve(__dirname,'..');
const testUrl='http://localhost:8787/Marcador-futbolito/';
const mockSdk=`
const data=JSON.parse(localStorage.getItem('fv-test-db')||'null')||{clubs:[{id:'club1',name:'Mala Clase',slug:'mala-clase'}],club_opponents:[{id:'op1',name:'All Rayan'}],club_competitions:[{id:'comp1',name:'Clausura Serie E',format:'eliminacion',status:'active'}],competition_fixtures:[],match_history:[]};
let sequence=Number(localStorage.getItem('fv-test-seq')||0);window.fakeDb=data;
export function createClient(){return {
 auth:{getUser:async()=>({data:{user:{id:'user1',email:'mock@example.test'}}})},
 rpc:async(name,params)=>{
  if(name==='is_platform_admin'||name==='is_club_manager')return {data:true};
  const rows=JSON.parse(localStorage.getItem('fv-test-live')||'[]'),persist=()=>localStorage.setItem('fv-test-live',JSON.stringify(rows));
  const active=rows.find(x=>x.status==='live');
  if(name==='list_match_broadcasts')return {data:rows.map(({token,snapshot,event_history,...x})=>x)};
  if(name==='get_active_match_for_operator')return {data:active||null};
  if(name==='create_match_broadcast'){
   await new Promise(r=>setTimeout(r,600));
   const item={id:'live'+(rows.length+1),token:String(rows.length+1).padStart(64,'a'),title:params.p_title,access_hours:params.p_hours,status:'draft',event_seq:0,event_history:[]};rows.push(item);persist();
   return {data:{id:item.id,token:item.token,status:item.status,access_hours:item.access_hours}}
  }
  if(name==='publish_match_broadcast'){
   await new Promise(r=>setTimeout(r,300));
   const row=rows.find(x=>x.id===params.p_id);if(active||!row||row.status!=='draft')return {error:{message:'Ya existe un enlace activo'}};
   row.status='live';row.published_at=new Date().toISOString();row.expires_at=new Date(Date.now()+params.p_hours*3600000).toISOString();persist();return {data:{status:row.status,expires_at:row.expires_at,published_at:row.published_at}}
  }
  if(name==='sync_match_broadcast'){
   const row=rows.find(x=>x.id===params.p_id);if(!row||row.status!=='live')return {error:{message:'No publicado'}};
   row.snapshot={...params.p_snapshot,synced_at:new Date().toISOString()};window.fakeSnapshot=params.p_snapshot;
   if(params.p_event){row.event_seq++;row.last_event=params.p_event;row.event_history.push(params.p_event)}
   if(params.p_snapshot.period===3)row.status='finished';persist();return {data:{status:row.status,event_seq:row.event_seq}}
  }
  if(name==='get_public_match'){const row=rows.find(x=>x.token===params.p_token&&['live','finished'].includes(x.status));return {data:row||null}}
  if(name==='revoke_match_broadcast'){const row=rows.find(x=>x.id===params.p_id);if(row){row.status='revoked';persist()}return {data:{status:'revoked'}}}
  if(name==='archive_match_with_period_fouls'){window.fakeArchive=params;return {data:{}}}return {data:null}
 },
 from(table){let filter=[],mode='select',insert,one=false;const b={select(){return b},eq(k,v){filter.push([k,v]);return b},in(){return b},order(){return b},limit(){return b},range(){return b},insert(v){mode='insert';insert=v;return b},single(){one=true;return b},maybeSingle(){one=true;return b},then(resolve){let rows=data[table]||[];if(mode==='insert'){const rec={id:'generated'+(++sequence),status:'scheduled',...insert};rows.push(rec);localStorage.setItem('fv-test-db',JSON.stringify(data));localStorage.setItem('fv-test-seq',String(sequence));return resolve({data:one?rec:[rec]})}const selected=rows.filter(x=>filter.every(([k,v])=>x[k]===undefined||x[k]===v));return resolve({data:one?selected[0]||null:selected})}};return b}
}}`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1});
 await c.addInitScript(()=>{localStorage.setItem('sb-cpqvrmorbwrrorrsobgj-auth-token',JSON.stringify({access_token:'mock',refresh_token:'mock',expires_at:Date.now()/1000+3600}));});
 const p=await c.newPage(), errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',d=>d.accept());
 await c.route('**/*', async r=>{
  const u=new URL(r.request().url());
  if(u.hostname==='localhost'){
   let f=path.join(base,decodeURIComponent(u.pathname.replace(/^\/Marcador-futbolito\//,'')));
   if(f.endsWith('/')||fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
   if(fs.existsSync(f)&&fs.statSync(f).isFile()){let ext=path.extname(f);return r.fulfill({path:f,contentType:ext==='.js'?'text/javascript':ext==='.css'?'text/css':ext==='.json'?'application/json':ext==='.svg'?'image/svg+xml':'text/html'});}
   return r.fulfill({status:404,body:'Not found'});
  }
  if(u.hostname==='cdn.jsdelivr.net'&&u.pathname.includes('supabase-js'))return r.fulfill({contentType:'text/javascript',body:mockSdk,headers:{'Access-Control-Allow-Origin':'*'}});
  if(u.hostname.endsWith('supabase.co')){
   let obj=null;
   if(u.pathname==='/auth/v1/user')obj={id:'user1',email:'mock@example.test',email_confirmed_at:'2026-01-01'};
   else if(u.pathname.endsWith('/clubs'))obj=[{id:'club1',name:'Mala Clase',slug:'mala-clase'}];
   else if(u.pathname.endsWith('/squads'))obj=[{id:'s1',name:'Mala Clase TC'},{id:'s2',name:'Mala Clase +30'}];
   else if(u.pathname.endsWith('/players'))obj=[{squad_id:'s1',shirt_number:'7',display_name:'Jugador test'},{squad_id:'s2',shirt_number:'8',display_name:'Otro test'}];
   else if(u.pathname.includes('/rpc/'))obj=true;
   return r.fulfill({contentType:'application/json',body:JSON.stringify(obj),headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET, POST, OPTIONS'}});
  }
  return r.abort();
 });
 try{
 await p.goto(testUrl+'?previo=1');await p.waitForFunction(()=>window.FutbolitoTorneos&&document.documentElement.classList.contains('futbolito-unlocked'));
 await p.locator('#fvDashboard').waitFor({state:'visible'});
 assert.equal(await p.locator('#fvDashboard').evaluate(e=>getComputedStyle(e).color),'rgb(244, 237, 249)');
 await p.waitForFunction(()=>window.FutbolitoCambiarPlantel);
 await p.selectOption('#fvSquad','Mala Clase TC');
 await p.screenshot({path:'/tmp/fv-dashboard.png'});
 await p.locator('#fvPrepare').click();await p.locator('#fvNewSubmit').waitFor({state:'visible'});
 await p.waitForFunction(()=>!document.querySelector('#fvNewSubmit').disabled);
 await p.selectOption('#fvCompetition','comp1');
 assert.equal(await p.locator('#fvNewMatchDialog').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(33, 26, 43)');
 await p.click('#fvPlayoff');
 assert.equal(await p.inputValue('#fvRound'),'Play off');
 assert.equal(await p.locator('#fvRival').evaluate(e=>e===document.activeElement),true);
 await p.fill('#fvRound','Semifinal');await p.fill('#fvRival','ALL RAYAN');await p.locator('#fvNewMatchDialog details summary').click();await p.fill('#fvPrepYellow','3');
 await p.click('#fvNewSubmit');await p.locator('#fvBoard').waitFor({state:'visible'});
 assert.equal(await p.evaluate(()=>window.fakeDb.club_opponents.length),1,'reuses prior opponent');
 assert.equal(await p.evaluate(()=>window.fakeDb.competition_fixtures[0].round_name),'Semifinal');
 assert.equal(await p.evaluate(()=>state.matchContext.fixtureId),'generated1');
 await p.locator('[data-action="goal-away-plus"]').click();
 await p.locator('[data-action="foul-home-plus"]').click();
 assert.deepEqual(await p.evaluate(()=>state.scores),[0,1]);
 // One tap publishes, three steps, minimize without pausing the board.
 await p.click('#fHubSettingsButton');await p.click('#hubTabLive');await p.fill('#hubLiveHours','8');await p.click('#hubSaveLive');
 await p.click('#fvLiveShare');await p.locator('#fvLiveProgress').waitFor({state:'visible'});
 await p.click('#fvLiveMinimize');assert.equal(await p.locator('#fvLiveProgress').isVisible(),false);
 await p.locator('[data-action="foul-away-plus"]').click();
 await p.waitForFunction(()=>document.querySelector('#fvLiveShare').dataset.state==='ready');
 assert.equal(await p.locator('#fvLivePop').isVisible(),false,'minimized progress must not obstruct the match');
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('fv-test-live'))[0].access_hours),8);
 await p.click('#fvLiveShare');await p.locator('#fvLivePop').waitFor({state:'visible'});
 await p.click('#fvLiveQr');await p.locator('#fvLiveQrCode svg').waitFor({state:'visible'});
 const publicUrl=await p.locator('#fvLiveQrUrl').getAttribute('href');
 await p.click('#fvLiveQrClose');
 const spectator=await c.newPage();spectator.on('pageerror',e=>errors.push(e.message));
 await spectator.goto(publicUrl);await spectator.locator('#content').waitFor({state:'visible'});
 assert.equal(await spectator.locator('#scoreAway').textContent(),'1');
 assert.equal(await spectator.locator('#goals').textContent(),'0Goles1');
 await p.click('#fvLiveShare');await p.locator('#fvLivePop').waitFor({state:'visible'});await p.click('#fvLivePopClose');
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('fv-test-live')).length),1,'one broadcast, no duplicates');
 for(const mode of ['quick','teams','pitch','dt']){await p.selectOption('#fvMode',mode);assert.deepEqual(await p.evaluate(()=>state.scores),[0,1]);assert.equal(await p.locator('#fv-foul-home').textContent(),'1');}
 await p.locator('[data-action="foul-home-minus"]').click();assert.equal(await p.locator('#fv-foul-home').textContent(),'0');await p.click('#fvUndo');assert.equal(await p.locator('#fv-foul-home').textContent(),'1');
 await p.click('#fvAuxOpen');await p.waitForFunction(()=>document.querySelector('#fvAuxTime').textContent!=='00:00',{},{timeout:4500});
 await p.click('#fvAuxToggle');const aux=await p.locator('#fvAuxTime').textContent();await p.waitForTimeout(1200);assert.equal(await p.locator('#fvAuxTime').textContent(),aux);
 assert.equal(await p.evaluate(()=>state.yellowSeconds),180);await p.evaluate(()=>{state.elapsed=23;render()});
 await p.locator('[data-action="yellow-away-plus"]').click();await p.fill('#manualPlayer','9');await p.click('#confirmYellow');
 assert.equal(await p.evaluate(()=>state.cards[0].sanctionSeconds),180);
 await p.locator('[data-action="yellow-away-minus"]').click();assert.equal(await p.locator('#fv-yellow-away').textContent(),'0');await p.click('#fvUndo');assert.equal(await p.locator('#fv-yellow-away').textContent(),'1');
 await p.evaluate(()=>{state.running=true;state.startedAt=Date.now()-(halfSeconds()+124)*1000;tick()});
 assert.equal(await p.locator('#fvClock').textContent(),'25:00');assert.match(await p.locator('#fvAdditionalTime').textContent(),/\+02:0[456]/);
 await p.screenshot({path:'/tmp/fv-board.png'});
 await p.reload();await p.waitForFunction(()=>window.FutbolitoTorneos&&document.documentElement.classList.contains('futbolito-unlocked'));await p.click('#fvContinue');assert.equal(await p.locator('#fvAdditional').isVisible(),true);
 await p.click('#fvNext');assert.equal(await p.evaluate(()=>state.period),2);assert.equal(await p.locator('#fvAdditional').isVisible(),false);assert.equal(await p.locator('#fvAux').isVisible(),true);
 await p.waitForFunction(()=>window.fakeSnapshot?.period===2);
 await spectator.waitForFunction(()=>document.querySelector('#period').textContent==='Segundo tiempo');
 assert.equal(await spectator.locator('#scoreAway').textContent(),'1');
 assert.deepEqual(await p.evaluate(()=>window.fakeSnapshot.scores),[0,1]);
 await p.click('#fvNext');await p.waitForFunction(()=>window.fakeArchive);assert.equal(await p.evaluate(()=>window.fakeArchive.p_fixture),'generated1');
 await p.waitForFunction(()=>!state.archivePending);
 await spectator.waitForFunction(()=>document.querySelector('#period').textContent.includes('FINALIZADO'));
 await spectator.close();
 await p.click('#fvNew');await p.waitForFunction(()=>!document.querySelector('#fvNewSubmit').disabled);
 await p.selectOption('#fvCompetition','');assert.equal(await p.locator('#fvRoundFields').isVisible(),false);
 await p.fill('#fvRival','Rival de prueba nuevo');await p.click('#fvNewSubmit');await p.locator('#fvNewMatchDialog').waitFor({state:'hidden'});
 assert.equal(await p.evaluate(()=>state.matchContext.competitionId),null);
 assert.equal(await p.evaluate(()=>window.fakeDb.club_opponents.length),2);
 assert.equal(await p.evaluate(()=>window.fakeDb.competition_fixtures.length),1);
 await p.click('#fHubShareButton');await p.click('#hubPhoto');await p.click('#hubSocialPregame');
 await p.locator('#pgCanvas').waitFor({state:'visible'});await p.selectOption('#pgLayer','group');
 await p.locator('#pgOpacity').evaluate(e=>{e.value=72;e.dispatchEvent(new Event('input'))});
 assert.equal(await p.locator('#pgOpacityOut').textContent(),'72%');
 await p.selectOption('#pgLayer','header');await p.selectOption('#pgFormat','story');
 assert.equal(await p.locator('#pgCanvas').evaluate(e=>e.height),1920);
 await p.screenshot({path:'/tmp/fv-editor.png'});
 await p.click('#pgClose');
 // Legacy championship selector: direct manual playoff entry.
 await p.click('#fHubSettingsButton');
 await p.click('#hubTabComp');
 await p.waitForFunction(()=>[...document.querySelectorAll('#hubPrepCompetition option')].some(o=>o.value==='comp1'));
 await p.selectOption('#hubPrepCompetition','comp1');
 await p.selectOption('#hubPrepRound','__new_playoff__');
 await p.locator('#fvNewMatchDialog').waitFor({state:'visible'});
 await p.waitForFunction(()=>!document.querySelector('#fvNewSubmit').disabled);
 assert.equal(await p.inputValue('#fvCompetition'),'comp1');
 assert.equal(await p.inputValue('#fvRound'),'Play off');
 assert.equal(await p.locator('#fvRival').evaluate(e=>e===document.activeElement),true);
 await p.fill('#fvRival','Rival playoff prueba');
 await p.click('#fvSchedule');
 await p.waitForFunction(()=>document.querySelector('#fvNewStatus').textContent.includes('Partido programado'));
 assert.equal(await p.evaluate(()=>window.fakeDb.competition_fixtures.find(f=>f.round_name==='Play off').competition_id),'comp1');
 await p.click('#fvPlayoff');
 assert.equal(await p.inputValue('#fvRound'),'Play off 2','no se reemplaza una instancia previa');
 assert.equal(await p.evaluate(()=>window.fakeDb.competition_fixtures.length),2);
 await p.click('#fvNewClose');
 await p.click('#hubSettingsClose');
 // Portal de equipos: tema oscuro y panel de avisos plegado por defecto.
 await p.goto(testUrl+'inicio/');
 await p.locator('#teamsBox').waitFor({state:'visible'});
 assert.equal(await p.locator('body').evaluate(e=>e.classList.contains('management')),true);
 assert.equal(await p.locator('#teamsBox').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(37, 29, 48)');
 await p.locator('#pushPanel').waitFor({state:'visible'});
 assert.equal(await p.locator('#pushPanel').evaluate(e=>e.open),false);
 assert.equal(await p.locator('#enablePush').isVisible(),false);
 assert.ok((await p.locator('#pushPanel').boundingBox()).height<=50);
 await p.locator('#pushPanel summary').click();
 assert.equal(await p.locator('#enablePush').isVisible(),true);
 await p.locator('#pushPanel summary').click();
 await p.screenshot({path:'/tmp/fv-clubs.png'});
 assert.deepEqual(errors,[]);
 console.log('PASS: mock authenticated dashboard, duplicate rival reuse, fixture association, all modes, undo, auxiliary pause, configured sanction, additional after reload, halftime, archive, playoff, automatic live share, minimized progress, actual QR, spectator sync, dark club portal and discreet access alerts.');
 }catch(e){console.error('ERRORS:',errors);await p.screenshot({path:'/tmp/fv-error.png'});throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
