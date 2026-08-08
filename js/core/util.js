/* ============================================================
   Small helpers used everywhere.
   ============================================================ */
var U = (function () {
  'use strict';

  /* ---------- numbers ---------- */

  /** round to the nearest 0.5 rupee — the shop's rule for every bill total */
  function round50(v) { return Math.round((+v || 0) * 2) / 2; }

  /** round to 2 dp, killing float dust like 29099.999999996 */
  function r2(v) { return Math.round((+v || 0) * 100) / 100; }

  /** round to 3 dp — weights are kept to milligrams */
  function r3(v) { return Math.round((+v || 0) * 1000) / 1000; }

  function num(v, dflt) {
    var n = parseFloat(v);
    return isFinite(n) ? n : (dflt || 0);
  }

  /** 1234567.5 -> "12,34,567.50"  (Indian grouping) */
  function money(v, dp) {
    dp = dp == null ? 2 : dp;
    var n = r2(v);
    return (n < 0 ? '-' : '') + Math.abs(n).toLocaleString('en-IN', {
      minimumFractionDigits: dp, maximumFractionDigits: dp
    });
  }
  function rs(v, dp) { return '₹' + money(v, dp); }

  /** weights print with trailing zeros trimmed: 2.500 -> "2.5" */
  function wt(v) {
    var n = r3(v);
    return n.toFixed(3).replace(/\.?0+$/, '') || '0';
  }
  function wt3(v) { return r3(v).toFixed(3); }

  var ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function twoDigit(n) {
    if (n < 20) return ONES[n];
    return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  }

  /** Indian numbering: crore / lakh / thousand / hundred */
  function inWords(v) {
    var n = Math.floor(Math.abs(r2(v)));
    var paise = Math.round((Math.abs(r2(v)) - n) * 100);
    if (n === 0 && !paise) return 'Zero Rupees Only';
    var parts = [];
    var crore = Math.floor(n / 10000000); n %= 10000000;
    var lakh  = Math.floor(n / 100000);   n %= 100000;
    var thou  = Math.floor(n / 1000);     n %= 1000;
    var hund  = Math.floor(n / 100);      n %= 100;
    if (crore) parts.push(twoDigit(crore) + ' Crore');
    if (lakh)  parts.push(twoDigit(lakh) + ' Lakh');
    if (thou)  parts.push(twoDigit(thou) + ' Thousand');
    if (hund)  parts.push(ONES[hund] + ' Hundred');
    if (n)     parts.push((parts.length ? 'and ' : '') + twoDigit(n));
    var s = 'Rupees ' + parts.join(' ');
    if (paise) s += ' and ' + twoDigit(paise) + ' Paise';
    return s + ' Only';
  }

  /* ---------- dates ---------- */

  /** local YYYY-MM-DD (never UTC — a 1am bill must not land on yesterday) */
  function today() { return ymd(new Date()); }
  function ymd(d) {
    var p = function (x) { return (x < 10 ? '0' : '') + x; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function parseYmd(s) {
    var a = String(s || '').split('-');
    return new Date(+a[0], (+a[1] || 1) - 1, +a[2] || 1);
  }
  /** 2026-08-06 -> "06-08-2026" */
  function dmy(s) {
    if (!s) return '';
    var a = String(s).split('-');
    return a.length === 3 ? a[2] + '-' + a[1] + '-' + a[0] : s;
  }
  function addDays(s, n) {
    var d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d);
  }
  function monthStart(s) { return String(s).slice(0, 8) + '01'; }
  function nowTime() {
    var d = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; };
    return p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function stamp() { return new Date().toISOString(); }

  /* ---------- strings / dom ---------- */

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function uid(prefix) {
    return (prefix || '') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function pad(n, len) {
    var s = String(n);
    while (s.length < len) s = '0' + s;
    return s;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  /** delegate: on(container,'click','.btn',handler) */
  function on(root, evt, sel, fn) {
    root.addEventListener(evt, function (e) {
      var t = e.target.closest(sel);
      if (t && root.contains(t)) fn.call(t, e, t);
    });
  }
  function debounce(fn, ms) {
    var t; return function () {
      var a = arguments, self = this;
      clearTimeout(t); t = setTimeout(function () { fn.apply(self, a); }, ms || 250);
    };
  }

  /* ---------- images ---------- */

  /**
   * Read a File and shrink it to fit `max` px, JPEG-encoded.
   * Keeps stored photos in the tens of KB so a few thousand items
   * still fit comfortably in browser storage.
   */
  function readImage(file, max, quality) {
    max = max || 640; quality = quality || 0.72;
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) return reject(new Error('Not an image'));
      var fr = new FileReader();
      fr.onerror = function () { reject(new Error('Could not read file')); };
      fr.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('Could not decode image')); };
        img.onload = function () {
          var w = img.width, h = img.height;
          var sc = Math.min(1, max / Math.max(w, h));
          w = Math.round(w * sc); h = Math.round(h * sc);
          var c = document.createElement('canvas');
          c.width = w; c.height = h;
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);   // flatten transparency for JPEG
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', quality));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 200);
  }

  function csv(rows) {
    return rows.map(function (r) {
      return r.map(function (c) {
        var s = c == null ? '' : String(c);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
  }

  return {
    round50: round50, r2: r2, r3: r3, num: num, money: money, rs: rs, wt: wt, wt3: wt3,
    inWords: inWords,
    today: today, ymd: ymd, dmy: dmy, parseYmd: parseYmd, addDays: addDays,
    monthStart: monthStart, nowTime: nowTime, stamp: stamp,
    esc: esc, uid: uid, pad: pad, $: $, $$: $$, on: on, debounce: debounce,
    readImage: readImage, download: download, csv: csv
  };
})();
