(() => {
  'use strict';
  const H = globalThis.CalendarHours, strings = globalThis.calendarStrings;
  const el = id => document.getElementById(id);
  const start = el('start'), end = el('end'), language = el('language');
  const hasLang = code => Object.hasOwn(strings, code);
  let prefs = H.read(), lang = 'en', stored = true, revision = 0;
  let signal = 'locked', pending = Promise.resolve();
  const capabilities = {permissions:['activeTab','scripting']};
  const extension = !!globalThis.chrome?.runtime?.id && !!globalThis.chrome?.permissions;
  let attached = null, access = false, busy = false;
  try {
    const saved = JSON.parse(localStorage.getItem(H.key) || '{}');
    prefs = H.read(saved);
    if (hasLang(saved?.language)) lang = saved.language;
  } catch { /* Invalid preferences fall back to English and the default range. */ }

  function save() {
    try {
      localStorage.setItem(H.key, JSON.stringify({...prefs, language:lang}));
      stored = true;
    } catch { stored = false; }
  }

  function feedback(state) {
    const s = strings[lang];
    signal = Object.hasOwn(s, state) ? state : 'error';
    el('status').dataset.state = signal;
    el('status').textContent = s[signal];
    el('hint').textContent = !stored ? s.unsaved : (signal === 'active' ? s.hint : '');
    el('grant').hidden = !extension || access;
    el('grant').disabled = busy;
    el('revoke').hidden = !access;
    el('revoke').disabled = busy;
    el('hint').hidden = !el('hint').textContent;
  }

  function draw() {
    const enabled = prefs.enabled, from = enabled ? prefs.start : 0, to = enabled ? prefs.end : 1440;
    el('windowed').setAttribute('aria-pressed', String(enabled));
    el('all').setAttribute('aria-pressed', String(!enabled));
    start.value = String(from);
    end.value = String(to);
    for (const opt of start.options) opt.disabled = Number(opt.value) >= to;
    for (const opt of end.options) opt.disabled = Number(opt.value) <= from;
    start.disabled = end.disabled = !enabled;
    el('range').style.left = (from / 14.4) + '%';
    el('range').style.width = ((to-from) / 14.4) + '%';
  }

  function translate() {
    const s = strings[lang];
    const digits = {fa:'۰۱۲۳۴۵۶۷۸۹', ar:'٠١٢٣٤٥٦٧٨٩'}[lang];
    const local = value => digits ? value.replace(/[0-9]/g, n => digits[Number(n)]) : value;
    document.documentElement.lang = lang;
    document.documentElement.dir = (lang === 'ar' || lang === 'fa') ? 'rtl' : 'ltr';
    document.title = s.title;
    language.value = lang;
    for (const id of ['title','windowed','reset','from','to','created','grant','revoke']) el(id).textContent = s[id];
    el('all').textContent = s.full;
    for (const id of ['language','mode','hours']) el(id).setAttribute('aria-label',s[id]);
    for (const h of [0,6,12,18,24]) el('t'+h).textContent = local(String(h).padStart(2,'0'));
    for (const menu of [start,end]) {
      for (const opt of menu.options) opt.text = local(H.clock(Number(opt.value)));
    }
    draw();
    feedback(signal);
  }

  // The user's toolbar click grants temporary access. Never request global
  // origin permissions, inspect the tab title, or keep a copy of its URL.
  async function connect() {
    const [tab] = await chrome.tabs.query({active:true, currentWindow:true});
    if (!tab?.url || !Number.isInteger(tab.id)) return null;
    const url = new URL(tab.url);
    if (url.origin !== 'https://calendar.google.com' || !/^\/calendar(?:\/|$)/.test(url.pathname)) return null;
    await chrome.scripting.executeScript({
      target:{tabId:tab.id}, files:['hours.js','calendar.js'], world:'ISOLATED'
    });
    return tab.id;
  }
  // No tab lookup or injection while the user is only previewing the range.
  function showAccess(allowed, first = false) {
    access = allowed;
    if (!allowed) return feedback('locked');
    attached = connect().catch(() => -1);
    apply(first);
  }

  function apply(first = false) {
    if (!access || busy || !attached) return feedback(signal);
    const token = ++revision;
    const range = {...prefs};
    const justEnabled = first || signal === 'reopen';
    feedback('applying');
    pending = pending.then(async () => {
      const id = await attached;
      if (token !== revision) return;
      if (id === null) return feedback(justEnabled ? 'reopen' : 'offline');
      if (id === -1) return feedback('error');
      const result = await chrome.tabs.sendMessage(id, {type:'hours.apply', range}, {frameId:0});
      if (token !== revision) return;
      feedback(result?.status);
      if (result?.status === 'waiting') setTimeout(async () => {
        if (token !== revision) return;
        try {
          const next = await chrome.tabs.sendMessage(id, {type:'hours.status'}, {frameId:0});
          if (token === revision) feedback(next?.status);
        } catch { if (token === revision) feedback('error'); }
      }, 800);
    }).catch(() => { if (token === revision) feedback('error'); });
  }

  function change(next) {
    if (!H.valid(next.start, next.end)) return draw();
    prefs = H.read(next);
    save();
    draw();
    apply();
  }
  for (let m = 0; m <= 1440; m += 30) {
    if (m < 1440) start.add(new Option(H.clock(m),String(m)));
    if (m > 0) end.add(new Option(H.clock(m),String(m)));
  }
  start.onchange = () => change({...prefs, start:Number(start.value)});
  end.onchange = () => change({...prefs, end:Number(end.value)});
  language.onchange = () => {
    lang = hasLang(language.value) ? language.value : 'en';
    save();
    translate();
  };
  el('windowed').onclick = () => change({...prefs, enabled:true});
  el('all').onclick = () => change({...prefs, enabled:false});
  el('reset').onclick = () => change(H.defaults);
  el('grant').onclick = async () => {
    if (!extension || busy || access) return;
    busy = true;
    try {
      // Invoke directly from the user's gesture. activeTab might only become
      // usable on the next toolbar click, depending on the Chrome version.
      const granted = await chrome.permissions.request(capabilities);
      busy = false;
      if (granted) showAccess(true, true);
      else feedback('denied');
    } catch { busy = false; feedback('denied'); }
  };
  el('revoke').onclick = async () => {
    if (!access || busy) return;
    busy = true;
    ++revision;
    try {
      await pending;
      const id = await attached;
      if (Number.isInteger(id) && id >= 0) {
        try {
          await chrome.tabs.sendMessage(id, {type:'hours.detach'}, {frameId:0});
        } catch { /* A tab that has navigated may have no listener. */ }
      }
      const removed = await chrome.permissions.remove(capabilities);
      if (!removed && await chrome.permissions.contains(capabilities)) throw new Error();
      attached = null;
      access = false;
      busy = false;
      feedback('revoked');
    } catch { busy = false; feedback('error'); }
  };
  translate();
  if (extension) {
    busy = true;
    feedback('locked');
    chrome.permissions.contains(capabilities).then(ok => {
      busy = false;
      showAccess(ok);
    }).catch(() => { busy = false; feedback('denied'); });
  } else feedback('preview');
})();
