// Times are minutes on the displayed clock, independent of UTC or DST.
(() => {
  'use strict';
  const defaults = Object.freeze({ start: 420, end: 1380, enabled: true });
  const key = 'calendarHours.preferences';
  function valid(start, end) {
    return [start, end].every(n => Number.isInteger(n) && n % 30 === 0) &&
      start >= 0 && end <= 1440 && end - start >= 30;
  }
  function read(obj) {
    if (!obj || !valid(obj.start, obj.end)) return { ...defaults };
    return { start: obj.start, end: obj.end, enabled: obj.enabled !== false };
  }
  function clock(m) {
    return [Math.floor(m / 60), m % 60].map(n => String(n).padStart(2, '0')).join(':');
  }
  function limits(range, origin, dayHeight, viewport, scrollHeight) {
    if (!range.enabled || !valid(range.start, range.end) ||
        ![origin, dayHeight, viewport, scrollHeight].every(Number.isFinite) ||
        dayHeight <= 0 || viewport <= 0 || scrollHeight < viewport) return null;
    const maximum = scrollHeight - viewport;
    const lo = Math.min(maximum, Math.max(0, origin + dayHeight * range.start / 1440));
    const hi = Math.max(lo, Math.min(maximum, origin + dayHeight * range.end / 1440 - viewport));
    return {lo, hi};
  }
  globalThis.CalendarHours = Object.freeze({ defaults, key, valid, read, clock, limits });
})();
