const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const s=fs.readFileSync(path.join(__dirname,'../menu-torneos.js'),'utf8');
const fn=s.slice(s.indexOf('const norm=s=>'),s.indexOf('async function ensureCompetition'));
(async()=>{
 const ctx=vm.createContext({club:{id:'club'},opponents:[{id:'existing',name:'All Rayan'}]});
 vm.runInContext(fn,ctx);
 let inserts=0;
 const db={from(){const b={insert(){inserts++;return b},select(){return b},single(){return Promise.resolve({status:409,error:{code:'23505'}})},eq(){return Promise.resolve({data:[{id:'existing',name:'All Rayan'},{id:'parallel',name:'Semifinal rival'}]})}};return b}};
 assert.equal((await ctx.ensureOpponent(db,' ALL   RAYAN ')).id,'existing');assert.equal(inserts,0);
 assert.equal((await ctx.ensureOpponent(db,'Semifinal rival')).id,'parallel');assert.equal(inserts,1);
 console.log('PASS rival reuse and conflict recovery.');
})().catch(e=>{console.error(e);process.exit(1)});
