const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const src = path.resolve(__dirname, '.');
require(path.join(src, 'hours.js'));
const H=globalThis.CalendarHours, config=require(path.join(src,'manifest.json'));
const supported = ['ar','en','fa','fr'];
assert.equal(config.version,'1.1.0');
assert.equal(config.manifest_version,3);
assert.equal(config.default_locale,'en');
assert.equal(config.author,'Optimum DM Corp.');
assert.deepEqual(config.optional_permissions,['activeTab','scripting']);
for (const k of ['permissions','host_permissions','optional_host_permissions','background','content_scripts','externally_connectable','oauth2','web_accessible_resources']) assert.ok(!(k in config),k);
assert.match(config.content_security_policy.extension_pages,/connect-src 'none'/);
assert.deepEqual(fs.readdirSync(path.join(src,'_locales')).sort(),supported);
require(path.join(src,'strings.js'));
const lang=globalThis.calendarStrings;
assert.deepEqual(Object.keys(lang).sort(),supported);
for (const code of supported) {
  const loc=require(path.join(src,'_locales',code,'messages.json'));
  assert.equal(loc.extName.message,'HourTuck');
  assert.ok(loc.extDescription.message.length<=132);
  assert.deepEqual(Object.keys(lang[code]).sort(),Object.keys(lang.en).sort());
  assert.ok(Object.values(lang[code]).every(v=>v.length>0));
}
const markup=fs.readFileSync(path.join(src,config.action.default_popup),'utf8');
assert.deepEqual([...markup.matchAll(/href="(https?:[^"]+)"/g)].map(m=>m[1]),['https://opdm.ca/']);
assert.match(markup,/rel="noopener noreferrer".+>Optimum DM Corp\.<\/a>/);
for(const [size,file] of Object.entries(config.icons)) {
  let data=fs.readFileSync(path.join(src,file));
  assert.equal(data.readUInt32BE(16),Number(size));
  assert.equal(data.readUInt32BE(20),Number(size));
}
for (const f of ['popup.js','hours.js','strings.js','calendar.js','popup.css']) {
  const s=fs.readFileSync(path.join(src,f),'utf8');
  assert.doesNotMatch(s,/\bfetch\(|sendBeacon|remoteCode|XMLHttpRequest|WebSocket|chrome\.identity|chrome\.storage|@import|\beval\(|\.innerHTML/);
}
console.log('PASS: brand, icons, four catalogs, optional API grants, no host permissions or background processes');
assert.equal(H.read(null).start,420);
assert.equal(H.clock(1440),'24:00');
assert.equal(H.clock(390),'06:30');
assert.equal(H.valid(450,450),false);
assert.equal(H.valid(460,480),false);
assert.equal(H.valid(420,1500),false);
assert.equal(H.valid(-30,0),false);
assert.deepEqual(H.limits(H.defaults,0,1440,780,1440),{lo:420,hi:600});
assert.equal(H.limits({...H.defaults,enabled:false},0,1440,780,1440),null);
let count=0;
for(let start=0;start<1440;start+=30)for(let end=start+30;end<=1440;end+=30){
  for(const hour of [32,48,52.5,60,72,88])for(const offset of [0,8,24]){
    const range=H.read({start,end,enabled:true});
    const height=Math.min(740, Math.floor(hour*(end-start)/60));
    const b=H.limits(range,offset,hour*24,height,hour*24+offset);
    assert.ok(b.lo<=b.hi);
    assert.equal(b.lo,offset+start/60*hour);
    assert.equal(b.hi+height,offset+end/60*hour);
    count++;
  }
}
console.log('PASS: '+count+' combinations of time ranges, row scaling and offsets. Manifest and settings OK.');
