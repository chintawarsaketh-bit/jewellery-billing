/* ============================================================
   Barcode scanning.

   Two ways in, both land in the same place:
     1. A hand scanner (USB or Bluetooth) types the code and presses
        Enter. Nothing here is needed for that - it is just a keyboard.
     2. The phone camera, via this module.

   Camera decoding uses the browser's built-in BarcodeDetector, which
   Chrome on Android has had for years. On a browser without it (iPhone
   Safari today) we say so plainly and fall back to typing the code.
   ============================================================ */
var Scan = (function () {
  'use strict';

  var stream = null, raf = null, detector = null, stopped = true;

  function supported() {
    return typeof window.BarcodeDetector !== 'undefined' &&
           !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  /** formats worth looking for on a jewellery tag */
  var FORMATS = ['code_128', 'code_39', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'qr_code'];

  function makeDetector() {
    return window.BarcodeDetector.getSupportedFormats().then(function (avail) {
      var want = FORMATS.filter(function (f) { return avail.indexOf(f) >= 0; });
      return new window.BarcodeDetector({ formats: want.length ? want : undefined });
    });
  }

  /**
   * Open the camera in a modal and call onCode(text) for each scan.
   * Return true from onCode to keep the camera open for the next tag
   * (handy when billing several pieces), anything else closes it.
   */
  function open(opts) {
    opts = opts || {};
    var onCode = opts.onCode || function () {};
    var keepOpen = !!opts.continuous;
    var seen = {};        // debounce: the camera reads the same tag many times a second

    if (!supported()) {
      return fallbackTyping(opts);
    }

    var body = UI.open({
      title: opts.title || 'Scan a tag',
      size: 'narrow',
      html:
        '<div class="scanbox">' +
          '<video id="scanVid" playsinline muted></video>' +
          '<div class="scan-frame"></div>' +
          '<div class="scan-status" id="scanStatus">Starting the camera…</div>' +
        '</div>' +
        '<div id="scanHits" class="scan-hits"></div>' +
        '<div style="margin-top:10px">' +
          '<label class="f">…or type the code by hand</label>' +
          '<div class="row tight">' +
            '<input id="scanManual" class="mono" placeholder="e.g. JW00001" style="flex:1">' +
            '<button class="btn" id="scanManualGo">Use</button>' +
          '</div>' +
        '</div>',
      buttons: [
        { label: 'Switch camera', cls: 'ghost', close: false, act: function () { flip(); return false; } },
        { label: 'Close', act: function () { stop(); return true; } }
      ],
      onOpen: function (b) {
        var m = U.$('#scanManual', b);
        var go = function () {
          var v = (m.value || '').trim();
          if (!v) return;
          m.value = '';
          if (onCode(v) !== true) { stop(); UI.close(); }
        };
        U.$('#scanManualGo', b).onclick = go;
        m.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
        start(b, onCode, keepOpen, seen);
      }
    });
    return body;
  }

  var facing = 'environment';
  function flip() {
    facing = (facing === 'environment') ? 'user' : 'environment';
    var b = document.getElementById('modalBody');
    stopCamera();
    if (b) start(b, currentOnCode, currentKeep, currentSeen);
  }

  var currentOnCode = null, currentKeep = false, currentSeen = null;

  function start(b, onCode, keepOpen, seen) {
    currentOnCode = onCode; currentKeep = keepOpen; currentSeen = seen;
    stopped = false;
    var vid = U.$('#scanVid', b);
    var status = U.$('#scanStatus', b);
    var hits = U.$('#scanHits', b);

    navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false
    }).then(function (s) {
      stream = s;
      vid.srcObject = s;
      return vid.play();
    }).then(function () {
      status.textContent = 'Point the camera at the barcode on the tag';
      return makeDetector();
    }).then(function (d) {
      detector = d;
      loop(vid, status, hits, onCode, keepOpen, seen);
    }).catch(function (err) {
      var msg = 'Could not open the camera.';
      if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
        msg = 'Camera permission was refused. Allow it in the browser address bar, then try again.';
      } else if (err && err.name === 'NotFoundError') {
        msg = 'No camera found on this device.';
      }
      status.innerHTML = '<span style="color:var(--bad)">' + U.esc(msg) + '</span>';
    });
  }

  function loop(vid, status, hits, onCode, keepOpen, seen) {
    if (stopped) return;
    var tick = function () {
      if (stopped) return;
      if (!detector || vid.readyState < 2) { raf = requestAnimationFrame(tick); return; }
      detector.detect(vid).then(function (codes) {
        if (stopped) return;
        if (codes && codes.length) {
          var raw = String(codes[0].rawValue || '').trim();
          var now = Date.now();
          if (raw && (!seen[raw] || now - seen[raw] > 2500)) {
            seen[raw] = now;
            beep();
            var known = Store.findItemByCode(raw);
            status.innerHTML = known
              ? '<span style="color:var(--ok)">✓ ' + U.esc(raw) + ' — ' + U.esc(known.name) + '</span>'
              : '<span style="color:var(--warn)">' + U.esc(raw) + ' — not in stock</span>';
            if (hits) {
              hits.insertAdjacentHTML('afterbegin',
                '<div class="scan-hit">' + (known ? '✓ ' : '? ') + U.esc(raw) +
                (known ? ' — ' + U.esc(known.name) : '') + '</div>');
            }
            var keep = onCode(raw);
            if (keep !== true || !keepOpen) { stop(); UI.close(); return; }
          }
        }
        raf = requestAnimationFrame(tick);
      }).catch(function () {
        raf = requestAnimationFrame(tick);
      });
    };
    tick();
  }

  /** short click so the counter knows a tag registered without looking */
  function beep() {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = 1750;
      g.gain.value = 0.05;
      o.connect(g); g.connect(ctx.destination);
      o.start();
      setTimeout(function () { o.stop(); ctx.close(); }, 70);
    } catch (e) { }
    if (navigator.vibrate) { try { navigator.vibrate(40); } catch (e) { } }
  }

  function stopCamera() {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    if (stream) {
      try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { }
      stream = null;
    }
  }
  function stop() { stopped = true; stopCamera(); detector = null; }

  /** browsers with no BarcodeDetector (iPhone Safari) still get a usable box */
  function fallbackTyping(opts) {
    var onCode = opts.onCode || function () { };
    return UI.open({
      title: opts.title || 'Enter the tag code',
      size: 'narrow',
      html:
        '<div class="hint" style="margin-bottom:10px">' +
          'This browser cannot decode barcodes with the camera. ' +
          '<b>Chrome on Android</b> can — or use a hand scanner, which works everywhere. ' +
          'For now, type the code printed under the barcode.' +
        '</div>' +
        '<label class="f">Tag code</label>' +
        '<input id="scanManual" class="mono" data-focus placeholder="e.g. JW00001">',
      buttons: [
        { label: 'Cancel' },
        { label: 'Use code', cls: 'primary', act: function (b) {
            var v = (U.$('#scanManual', b).value || '').trim();
            if (!v) return false;
            onCode(v);
            return true;
          } }
      ],
      onOpen: function (b) {
        U.$('#scanManual', b).addEventListener('keydown', function (e) {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          var v = (this.value || '').trim();
          if (!v) return;
          onCode(v);
          UI.close();
        });
      }
    });
  }

  return { open: open, stop: stop, supported: supported };
})();
