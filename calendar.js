// The timed canvas stays intact. Only its scroll position and, for very tall
// windows, the height of its viewport are constrained. No event data is read.
(() => {
  'use strict';
  // Guard the destination again after the popup check in case of navigation.
  if (location.origin !== 'https://calendar.google.com' ||
      !/^\/calendar(?:\/|$)/.test(location.pathname) ||
      globalThis.__calendarHoursListening) return;
  globalThis.__calendarHoursListening = true;
  const H = globalThis.CalendarHours;
  let prefs, binding, timer, resetPosition = true, path = location.pathname;
  let status = 'waiting';
  const blocked = /\/(month|year|agenda|schedule|settings|eventedit|appointment|search|tasks)(?:\/|$)/i;
  const isScroller = node => /^(auto|scroll|overlay)$/.test(getComputedStyle(node).overflowY);
  const usable = el => el && el.isConnected && el.clientWidth > 125 && el.clientHeight > 0;
  const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

  function geometry(node, pane) {
    const rect = node.getBoundingClientRect(), box = pane.getBoundingClientRect();
    const day = rect.height;
    const origin = rect.top - box.top - pane.clientTop + pane.scrollTop;
    // A full timed surface should finish close to the bottom of its own pane.
    const expectedHeight = Math.max(pane.clientHeight, origin + day);
    if (day < 24 * 22 || day > 24 * 220 || origin < -4 || origin > day / 8 ||
        Math.abs(pane.scrollHeight - expectedHeight) > Math.max(35, day / 24)) return null;
    return { node, pane, origin: Math.max(0, origin), day };
  }

  function findGrid() {
    const root = document.querySelector('main, [role="main"]') || document.body;
    if (!root || blocked.test(location.pathname)) return null;
    // Ignore the mini calendar, all-day strip, dialogs and short date labels.
    // Neither generated class names nor translated hour labels are required.
    const checked = new Set();
    function inspect(surface) {
      if (checked.has(surface)) return null;
      checked.add(surface);
      if (surface.offsetHeight < 528 || !surface.offsetWidth ||
          surface.closest('[role="dialog"],aside,nav,[data-eventid],[aria-hidden="true"][inert]')) return null;
      for (let parent = surface.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
        if (usable(parent) && parent.scrollHeight >= 528 && isScroller(parent)) {
          const g = geometry(surface, parent);
          if (g) return g;
        }
        if (parent === root) break;
      }
      return null;
    }

    for (const anchor of root.querySelectorAll('[data-datekey]')) {
      // Depending on the view, the date sits on the column or a child.
      for (let n = anchor, i = 0; n && n !== root && i < 5; ++i, n = n.parentElement) {
        if (n.offsetHeight < 528) continue;
        if (isScroller(n)) break;
        const g = inspect(n);
        if (g) return g;
      }
    }
    // A second anchor for layouts with date keys only in the header: look
    // for an actual stack of evenly spaced rows, not the text of clock labels.
    const groups = root.querySelectorAll('div, section, ol, [role="rowgroup"]');
    for (const group of groups) {
      const count = group.childElementCount;
      if (!((count >= 23 && count <= 25) || count === 48) || group.offsetHeight < 528) continue;
      const sample = [0, 5, 11, 17, 22].map(i => group.children[i].getBoundingClientRect().top);
      const unit = group.getBoundingClientRect().height / (count === 48 ? 48 : 24);
      if (![5, 11, 17, 22].every((v, i) => Math.abs(sample[i + 1] - sample[0] - unit * v) < 3)) continue;
      const g = inspect(group);
      if (g) return g;
    }
    return null;
  }

  function constrain() {
    const b = binding;
    if (!b || !b.limits) return;
    const before = b.pane.scrollTop;
    const target = clamp(before, b.limits.lo, b.limits.hi);
    // Chrome may round scroll positions to physical pixels at fractional zoom.
    if (Math.abs(target - before) > 0.75) b.pane.scrollTop = target;
  }

  function restoreSize(b) {
    if (!b.cap) return;
    if (b.pane.style.getPropertyValue('max-height') === b.cap) {
      if (b.oldMax) b.pane.style.setProperty('max-height', b.oldMax, b.priority);
      else b.pane.style.removeProperty('max-height');
    }
    b.cap = '';
  }

  function release(restorePosition = false) {
    const b = binding;
    if (!b) return;
    binding = null;
    b.resize.disconnect();
    b.pane.removeEventListener('scroll', constrain);
    restoreSize(b);
    if (restorePosition && b.pane.isConnected) b.pane.scrollTop = b.before;
  }

  function attach(g) {
    const pane = g.pane;
    const resize = new ResizeObserver(() => schedule(false, 60));
    binding = {
      pane, node:g.node, before:pane.scrollTop, resize, limits:null, cap:'',
      oldMax:pane.style.getPropertyValue('max-height'),
      priority:pane.style.getPropertyPriority('max-height')
    };
    resize.observe(pane);
    resize.observe(g.node);
    pane.addEventListener('scroll', constrain, { passive: true });
  }

  function refresh() {
    clearTimeout(timer);
    timer = null;
    if (!prefs) return;
    if (!prefs.enabled || (prefs.start === 0 && prefs.end === 1440)) {
      release(true);
      status = 'all';
      return;
    }
    if (path !== location.pathname) {
      path = location.pathname;
      resetPosition = true;
      release();
    }
    if (blocked.test(path) || !/^\/calendar(?:\/|$)/.test(path)) {
      release();
      status = 'other';
      return;
    }
    let g = null;
    if (binding && usable(binding.pane) && binding.node.isConnected &&
        binding.pane.contains(binding.node) && isScroller(binding.pane)) {
      g = geometry(binding.node, binding.pane);
    }
    if (!g) {
      release();
      g = findGrid();
    }
    if (!g) {
      status = 'waiting';
      return;
    }
    const fresh = !binding;
    if (fresh) attach(g);
    const b = binding;
    const span = Math.max(1, Math.floor(g.day * (prefs.end - prefs.start) / 1440));
    // Keep a naturally shorter viewport shorter. A tall viewport must be able
    // to scroll even on a monitor that normally fits all 24 hours.
    if (b.cap && b.cap !== span + 'px') restoreSize(b);
    if (b.pane.clientHeight > span + 1 && !b.cap) {
      b.cap = span + 'px';
      b.pane.style.setProperty('max-height', b.cap, 'important');
    }
    const h = b.pane.clientHeight;
    if (h > span + 3 || !h) {
      release();
      status = 'waiting';
      return;
    }
    b.limits = H.limits(prefs, g.origin, g.day, h, b.pane.scrollHeight);
    if (!b.limits) {
      release();
      status = 'waiting';
      return;
    }
    if (fresh || resetPosition) b.pane.scrollTop = b.limits.lo;
    resetPosition = false;
    constrain();
    status = 'active';
  }

  function schedule(reset = false, delay = 100) {
    resetPosition ||= reset;
    if (timer == null) timer = setTimeout(refresh, delay);
  }

  const changes = new MutationObserver(() => {
    if (prefs?.enabled && !document.hidden) schedule(false, 140);
  });
  function start() {
    changes.observe(document.body, {
      childList:true, subtree:true, attributes:true, attributeFilter:['data-datekey']
    });
    const controller = new AbortController();
    const options = { signal:controller.signal, passive:true };
    function onMessage(message, sender, respond) {
      if (sender.id !== chrome.runtime.id) return;
      if (message?.type === 'hours.detach') {
        clearTimeout(timer);
        changes.disconnect();
        controller.abort();
        release(true);
        prefs = null;
        chrome.runtime.onMessage.removeListener(onMessage);
        delete globalThis.__calendarHoursListening;
        respond({status:'all'});
        return;
      }
      if (message?.type === 'hours.apply') {
        const next = H.read(message.range);
        resetPosition ||= !prefs || prefs.start !== next.start ||
          prefs.end !== next.end || prefs.enabled !== next.enabled;
        prefs = next;
      } else if (message?.type !== 'hours.status') {
        return;
      }
      refresh();
      respond({status});
    }
    chrome.runtime.onMessage.addListener(onMessage);
    addEventListener('resize', () => schedule(false, 60), options);
    addEventListener('popstate', () => schedule(true, 50), options);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(); }, options);
    addEventListener('pageshow', () => schedule(), options);
    addEventListener('pagehide', () => { clearTimeout(timer); timer = null; release(); }, options);
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, {once:true});
})();
