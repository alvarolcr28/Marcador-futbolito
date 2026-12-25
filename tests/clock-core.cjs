const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
// Exercise actual functions extracted from both club pages; replace only DOM rendering/time.
for(const file of ['index.html','larraguibel/index.html']){
 const src=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
 const part=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
 const storage=new Map();let now=10_000_000;
 const elements={homeTeam:{value:'Local'},halfMinutes:{value:'25'},toggleBtn:{},periodBtn:{},resetBtn:{}};
 const c=vm.createContext({$:id=>elements[id],state:{period:1,elapsed:0,running:false,startedAt:0,scores:[0,0],totalFouls:[0,0],periodFouls:[0,0],goals:[],cards:[],redCards:[],homeTeam:'Local',halfMinutes:25,teams:{}},localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)},DEFAULT_TEAMS:{},APP_STORAGE_KEY:'test',interval:null,render(){},Date:{now:()=>now},setInterval:()=>1,clearInterval(){},confirm:()=>true,alert:()=>{}});
 vm.runInContext(part('function save(){','function teamName(){')+part('function gameClockSeconds(){','function renderSanctionBubbles(){')+part('function additionalSeconds(){','let goalTarget'),c);
 const run=s=>vm.runInContext(s,c);
 run('state.yellowSeconds=180; $("toggleBtn").onclick()');now+=60_000;run('tick()');assert.equal(c.state.elapsed,60);
 const card={gameClockAt:60,sanctionSeconds:180};
 c.card=card;
 assert.equal(run('sanctionRemaining(card)'),180);
 now+=61_000;run('tick()');assert.equal(run('sanctionRemaining(card)'),119);
 run('save()');assert.equal(JSON.parse(storage.get('test')).running,true);
 run('load()');assert.equal(c.state.running,true);
 now+=((25*60)-121+124)*1000;run('tick()');assert.equal(c.state.elapsed,1500);assert.equal(run('additionalSeconds()'),124);assert.equal(c.state.running,false);
 now+=1000;assert.equal(run('additionalSeconds()'),125);
 c.late={gameClockAt:1625,sanctionSeconds:180};
 run('$("periodBtn").onclick()');assert.equal(c.state.period,2);assert.equal(c.state.elapsed,0);assert.equal(run('additionalSeconds()'),0);assert.equal(run('sanctionRemaining(late)'),180);
 run('$("toggleBtn").onclick()');now+=30_000;run('tick()');assert.equal(run('sanctionRemaining(late)'),150);
 run('$("periodBtn").onclick()');assert.equal(c.state.period,3);
 run('$("resetBtn").onclick()');assert.equal(c.state.period,1);assert.equal(c.state.completedPlaySeconds,0);
 console.log('PASS clocks, persistence, sanctions, transition and reset:',file);
}
