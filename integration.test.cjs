// Model the grid's layout/scroll and chrome.* APIs without a browser or network.
const vm = require('node:vm');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const directory = path.resolve(__dirname,'.');
const pending = new Map(); let seq=0, then=0;
function schedule(f,t){pending.set(++seq,{f,t:then+t});return seq;}
async function advance(delta=500) {
  const until = then+delta;
  for (let i=0; i<300; i++) {
    await Promise.resolve();
    const tasks=[...pending.entries()].filter(([,v])=>v.t<=until).sort((a,b)=>a[1].t-b[1].t);
    if (!tasks.length) {
      await new Promise(resolve=>setImmediate(resolve));
      if (![...pending.values()].some(t=>t.t<=until)) {then=until;return;}
      continue;
    }
    let [k,o]=tasks[0]; pending.delete(k);then=o.t; o.f();
  }
  throw new Error('unstable timers');
}
class Field {
  constructor(){this.options=[];this.dataset={};this.style={};this.attrs={};}
  add(o){this.options.push(o)}
  setAttribute(k,v){this.attrs[k]=v}
  input(v){this.value=String(v);this.onchange()}
}
const fields={};
for(const [,s] of fs.readFileSync(path.join(directory,'popup.html'),'utf8').matchAll(/id="([^"]+)"/g))fields[s]=new Field();
let resize,mutate,receiver,grid,scroll={},raw={},dates=true,rows=true,origin=0,viewport=445,scale=60;
let innerStyles={};
const pane = {
 clientWidth:900, isConnected:true,clientTop:0, offsetWidth:900,top:124,pos:0,
 get clientHeight(){return Math.min(viewport,parseFloat(innerStyles['max-height'])||Infinity)},
 get scrollHeight(){return Math.max(this.clientHeight,origin+24*scale)},
 get scrollTop(){return this.pos},
 set scrollTop(v){this.pos=Math.max(0,Math.min(this.scrollHeight-this.clientHeight,v));scroll.scroll?.()},
 getBoundingClientRect(){return {top:this.top,height:this.clientHeight}},
 contains:n=>n===grid,addEventListener(k,f){scroll[k]=f}, removeEventListener(k){delete scroll[k]},
 style:{getPropertyValue:k=>innerStyles[k]??'',getPropertyPriority:()=>'',setProperty(k,v){innerStyles[k]=v},removeProperty(k){delete innerStyles[k]}}
};
function fresh(){
 if(grid) grid.isConnected=false;
 grid={isConnected:true,offsetWidth:105,get offsetHeight(){return 24*scale},parentElement:pane,
  getBoundingClientRect:()=>({height:24*scale,top:pane.top+origin-pane.scrollTop}),closest:()=>null,
  childElementCount:24,children:Array.from({length:24},(_,i)=>({getBoundingClientRect:()=>({top:pane.top+origin-pane.scrollTop+i*scale})}))};
}
fresh();
const root={querySelectorAll:s=>s==='[data-datekey]'?(dates?[grid]:[]):(rows?[grid]:[])};
pane.parentElement=root;
const document={documentElement:{},body:{},hidden:false,getElementById:id=>fields[id],querySelector:()=>root,addEventListener:()=>{}};
let authorized=false, approve=false, queries=0, injected=0, requests=0, current, localOK=true;
const week='https://calendar.google.com/calendar/u/0/r/week/2030/1/4';
current=week;
const context=vm.createContext({
  document, URL, AbortController, location:new URL(week),addEventListener:()=>{},
  localStorage:{getItem:k=>raw[k],setItem:(k,v)=>{if(!localOK)throw Error('blocked');raw[k]=v}},
  chrome:{
    permissions:{
      contains:async()=>authorized,
      request:async p=>{requests++;assert.equal(p.permissions.join(','),'activeTab,scripting');return authorized=approve},
      remove:async()=>{authorized=false;return true}
    },
    scripting:{executeScript:async({target,files,world})=>{
      assert.ok(authorized);
      assert.equal(world,'ISOLATED');
      assert.equal(target.tabId,2);
      assert.equal(files.join(','),'hours.js,calendar.js');
      injected++;
      for(const f of files) load(f);
    }},
    runtime:{id:'fixture',onMessage:{addListener:f=>{assert.equal(receiver,undefined);receiver=f},removeListener:f=>{assert.equal(receiver,f);receiver=undefined}}},
    tabs:{query:async opts=>{queries++;assert.ok(opts.active && opts.currentWindow);return [{id:2,url:current}]},sendMessage:async(id,msg)=>new Promise(resolve=>receiver(msg,{id:'fixture'},resolve))}
  },
  setTimeout:schedule,clearTimeout:k=>pending.delete(k),
  ResizeObserver:class {constructor(f){resize=f}observe(){}disconnect(){}},
  MutationObserver:class {constructor(f){mutate=f}observe(){}disconnect(){mutate=undefined}},
  Option:class {constructor(text,value){this.value=value;this.text=text}},
  getComputedStyle:n=>({overflowY:n===pane?'auto':'visible'})
});
function load(file){vm.runInContext(fs.readFileSync(path.join(directory,file),'utf8'),context,{filename:file});}
function open(){for(const f of Object.values(fields))f.options=[];for (const file of ['hours.js','strings.js','popup.js'])load(file)}
open();
const position=n=>assert.equal(pane.scrollTop,n), state=s=>assert.equal(fields.status.dataset.state,s);
async function status(){let result;receiver({type:'hours.status'},{id:'fixture'},r=>result=r.status);return result}
async function run(){
 await advance();state('locked');
 assert.equal(queries,0);assert.equal(injected,0);assert.equal(requests,0);
 assert.equal(document.documentElement.lang,'en');assert.equal(fields.language.value,'en');
 fields.start.input(360);await advance();position(0);assert.equal(queries,0);
 assert.equal(fields.range.style.left,'25%');
 for (const [lang,dir,clock] of [['fa','rtl','۰۶:۰۰'],['ar','rtl','٠٦:٠٠'],['fr','ltr','06:00'],['en','ltr','06:00']]){
   fields.language.input(lang);
   assert.equal(fields.start.options[12].text,clock);
   assert.equal(fields.created.textContent,context.calendarStrings[lang].created);
   assert.equal(document.documentElement.dir,dir);assert.equal(document.documentElement.lang,lang);
   assert.equal(fields.status.textContent,context.calendarStrings[lang].locked);
   assert.equal(JSON.parse(raw['calendarHours.preferences']).language,lang);
 }
 fields.language.input('fa');open();await advance();assert.equal(fields.language.value,'fa');assert.equal(fields.start.value,'360');
 fields.language.input('en');fields.reset.onclick();
 await fields.grant.onclick();await advance();state('denied');
 assert.equal(queries,0);assert.equal(injected,0);assert.equal(requests,1);
 approve=true;current=undefined;await fields.grant.onclick();await advance();state('reopen');
 assert.equal(injected,0);
 for(const address of ['https://calendar.google.com.evil.invalid/calendar','http://calendar.google.com/calendar','https://calendar.google.com/calendarOther','https://example.org/']){
   current=address;open();await advance();state('offline');assert.equal(injected,0);
 }
 current=week;open();await advance();position(420);state('active');
 assert.equal(injected,1);
 open();await advance();state('active');assert.equal(injected,2);
 let response=false;receiver({type:'hours.detach'},{id:'other'},()=>{response=true});
 assert.equal(response,false);position(420);
 console.log('PASS: English default, translations, RTL, memory, offline preview, denial, grant, origin and sender checks, reopening');

 assert.equal(fields.start.options.length,48);assert.equal(fields.end.options.length,48);
 console.log('PASS: defaults, popup and grid');
 pane.scrollTop=0;position(420);pane.scrollTop=640;position(640);pane.scrollTop=1300;position(935);
 mutate();await advance();position(935);assert.equal(grid.children.length,24);
 console.log('PASS: early, normal, late and rerender scroll');
 fields.all.onclick();await advance();position(0);state('all');assert.ok(fields.start.disabled);
 pane.scrollTop=980;position(980);
 fields.windowed.onclick();await advance();position(420);
 fields.start.input(390);await advance();position(390);assert.equal(JSON.parse(raw['calendarHours.preferences']).start,390);
 fields.end.input(600);await advance();position(390);assert.equal(pane.clientHeight,210);
 assert.equal(fields.start.options.find(o=>o.value==='600').disabled,true);
 fields.all.onclick();await advance();assert.equal(pane.clientHeight,445);
 fields.windowed.onclick();await advance();position(390);assert.equal(fields.end.value,'600');
 console.log('PASS: full day, half hour, range validation, memory and short range');
 fields.reset.onclick();await advance();position(420);
 viewport=1800;resize();await advance();position(420);assert.equal(pane.clientHeight,960);
 fields.all.onclick();await advance();assert.equal(pane.clientHeight,1800);
 viewport=445;fields.reset.onclick();await advance();position(420);
 console.log('PASS: very tall window, default reset, CSS restoration');
 scale=48; origin=12;resize();await advance();pane.scrollTop=0;position(348);
 fresh();dates=false;mutate();await advance();position(348);
 pane.scrollTop=900;position(671);assert.equal(await status(),'active');
 console.log('PASS: display density, offset, replacement, 24-row fallback');
 context.location.pathname='/calendar/u/0/r/month/2030/1/1';mutate();await advance();pane.scrollTop=0;position(0);assert.equal(await status(),'other');
 context.location.pathname='/calendar/u/0/r/day/2030/1/5';fresh();rows=false;mutate();await advance();position(0);assert.equal(await status(),'waiting');
 dates=true;mutate();await advance();position(348);assert.equal(await status(),'active');
 console.log('PASS: no changes in month or unrecognized layout, resumes in day view');
 await fields.revoke.onclick();await advance();state('revoked');assert.equal(receiver,undefined);assert.equal(authorized,false);
 assert.equal(scroll.scroll,undefined);assert.equal(innerStyles['max-height'],undefined);
 const previous=queries;open();await advance();state('locked');assert.equal(queries,previous);
 await fields.grant.onclick();await advance();state('active');assert.ok(receiver);
 fields.start.input(450);fields.start.input(480);fields.start.input(420);await advance();position(348);
 localOK=false;fields.language.input('fr');assert.equal(fields.hint.textContent,context.calendarStrings.fr.unsaved);
 localOK=true;
 raw['calendarHours.preferences']='invalid JSON';open();await advance();assert.equal(fields.language.value,'en');
 context.chrome=undefined;open();await advance();state('preview');assert.equal(fields.grant.hidden,true);
 console.log('PASS: access removal and re-enabling, rapid edits, storage failure, corrupt settings, preview without Chrome APIs');
}
run().catch(e=>{console.error(e);process.exitCode=1});
