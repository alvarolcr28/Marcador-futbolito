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
 rpc:async(name,params)=>{if(name==='is_platform_admin'||name==='is_club_manager')return {data:true};if(name==='get_active_match_for_operator')return {data:window.fakeLive||null};if(name==='sync_match_broadcast'){window.fakeSnapshot=params.p_snapshot;return {data:{status:params.p_snapshot.period===3?'finished':'live'}}}if(name==='archive_match_with_period_fouls'){window.fakeArchive=params;return {data:{}}}return {data:null}},
 from(table){let filter=[],mode='select',insert,one=false;const b={select(){return b},eq(k,v){filter.push([k,v]);return b},in(){return b},order(){return b},limit(){return b},range(){return b},insert(v){mode='insert';insert=v;return b},single(){one=true;return b},maybeSingle(){one=true;return b},then(resolve){let rows=data[table]||[];if(mode==='insert'){const rec={id:'generated'+(++sequence),status:'scheduled',...insert};rows.push(rec);localStorage.setItem('fv-test-db',JSON.stringify(data));localStorage.setItem('fv-test-seq',String(sequence));return resolve({data:one?rec:[rec]})}const selected=rows.filter(x=>filter.every(([k,v])=>x[k]===undefined||x[k]===v));return resolve({data:one?selected[0]||null:selected})}};return b}
}}`;
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1});
 await c.addInitScript(()=>{localStorage.setItem('sb-cpqvrmorbwrrorrsobgj-auth-token',JSON.stringify({access_token:'mock',refresh_token:'mock',expires_at:Date.now()/1000+3600}));});
 const p=await c.newPage(), errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('dialog',d=>d.accept());
 await p.route('**/*', async r=>{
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
 await p.waitForFunction(()=>window.FutbolitoCambiarPlantel);
 await p.selectOption('#fvSquad','Mala Clase TC');
 await p.screenshot({path:'/tmp/fv-dashboard.png'});
 await p.locator('#fvPrepare').click();await p.locator('#fvNewSubmit').waitFor({state:'visible'});
 await p.waitForFunction(()=>!document.querySelector('#fvNewSubmit').disabled);
 await p.selectOption('#fvCompetition','comp1');await p.fill('#fvRound','Semifinal');await p.fill('#fvRival','ALL RAYAN');
 await p.click('#fvNewSubmit');await p.locator('#fvBoard').waitFor({state:'visible'});
 assert.equal(await p.evaluate(()=>window.fakeDb.club_opponents.length),1,'reuses prior opponent');
 assert.equal(await p.evaluate(()=>window.fakeDb.competition_fixtures[0].round_name),'Semifinal');
 assert.equal(await p.evaluate(()=>state.matchContext.fixtureId),'generated1');
 await p.locator('[data-action="goal-away-plus"]').click();
 await p.locator('[data-action="foul-home-plus"]').click();
 assert.deepEqual(await p.evaluate(()=>state.scores),[0,1]);
 for(const mode of ['quick','teams','pitch','dt']){await p.selectOption('#fvMode',mode);assert.deepEqual(await p.evaluate(()=>state.scores),[0,1]);assert.equal(await p.locator('#fv-foul-home').textContent(),'1');}
 await p.locator('[data-action="foul-home-minus"]').click();assert.equal(await p.locator('#fv-foul-home').textContent(),'0');await p.click('#fvUndo');assert.equal(await p.locator('#fv-foul-home').textContent(),'1');
 await p.click('#fvAuxOpen');await p.waitForFunction(()=>document.querySelector('#fvAuxTime').textContent!=='00:00',{},{timeout:4500});
 await p.click('#fvAuxToggle');const aux=await p.locator('#fvAuxTime').textContent();await p.waitForTimeout(1200);assert.equal(await p.locator('#fvAuxTime').textContent(),aux);
 await p.evaluate(()=>{state.yellowSeconds=180;state.elapsed=23;render()});
 await p.locator('[data-action="yellow-away-plus"]').click();await p.fill('#manualPlayer','9');await p.click('#confirmYellow');
 assert.equal(await p.evaluate(()=>state.cards[0].sanctionSeconds),180);
 await p.locator('[data-action="yellow-away-minus"]').click();assert.equal(await p.locator('#fv-yellow-away').textContent(),'0');await p.click('#fvUndo');assert.equal(await p.locator('#fv-yellow-away').textContent(),'1');
 await p.evaluate(()=>{state.running=true;state.startedAt=Date.now()-(halfSeconds()+124)*1000;tick()});
 assert.equal(await p.locator('#fvClock').textContent(),'25:00');assert.match(await p.locator('#fvAdditionalTime').textContent(),/\+02:0[456]/);
 await p.screenshot({path:'/tmp/fv-board.png'});
 await p.reload();await p.waitForFunction(()=>window.FutbolitoTorneos&&document.documentElement.classList.contains('futbolito-unlocked'));await p.click('#fvContinue');assert.equal(await p.locator('#fvAdditional').isVisible(),true);
 await p.click('#fvNext');assert.equal(await p.evaluate(()=>state.period),2);assert.equal(await p.locator('#fvAdditional').isVisible(),false);assert.equal(await p.locator('#fvAux').isVisible(),true);
 await p.evaluate(()=>{window.fakeLive={id:'mock-live'};window.dispatchEvent(new CustomEvent('futbolito:live-published',{detail:{id:'mock-live'}}))});
 await p.waitForFunction(()=>window.fakeSnapshot?.period===2);
 assert.deepEqual(await p.evaluate(()=>window.fakeSnapshot.scores),[0,1]);
 await p.click('#fvNext');await p.waitForFunction(()=>window.fakeArchive);assert.equal(await p.evaluate(()=>window.fakeArchive.p_fixture),'generated1');
 await p.waitForFunction(()=>!state.archivePending);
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
 assert.deepEqual(errors,[]);
 console.log('PASS: mock authenticated dashboard, duplicate rival reuse, fixture association, all modes, undo, auxiliary pause, configured sanction, additional after reload, halftime and archive.');
 }catch(e){console.error('ERRORS:',errors);await p.screenshot({path:'/tmp/fv-error.png'});throw e}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
