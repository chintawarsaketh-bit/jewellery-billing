/* ============================================================
   Code 128 barcode generator -> inline SVG
   Subset B (all printable ASCII), with automatic switch to
   subset C for runs of >=4 digits (shorter, denser barcodes).
   Every hand scanner on the market reads Code 128.
   ============================================================ */
(function (global) {
  'use strict';

  // bar/space width patterns for values 0..106 (106 = STOP)
  var PATTERNS = [
    '212222','222122','222221','121223','121322','131222','122213','122312','132212','221213',
    '221312','231212','112232','122132','122231','113222','123122','123221','223211','221132',
    '221231','213212','223112','312131','311222','321122','321221','312212','322112','322211',
    '212123','212321','232121','111323','131123','131321','112313','132113','132311','211313',
    '231113','231311','112133','112331','132131','113123','113321','133121','313121','211331',
    '231131','213113','213311','213131','311123','311321','331121','312113','312311','332111',
    '314111','221411','431111','111224','111422','121124','121421','141122','141221','112214',
    '112412','122114','122411','142112','142211','241211','221114','413111','241112','134111',
    '111242','121142','121241','114212','124112','124211','411212','421112','421211','212141',
    '214121','412121','111143','111341','131141','114113','114311','411113','411311','113141',
    '114131','311141','411131',
    // 103 = Start A, 104 = Start B, 105 = Start C, 106 = Stop
    '211412','211214','211232','2331112'
  ];
  if (PATTERNS.length !== 107) throw new Error('Code128 table must hold 107 patterns');
  var START_B = 104, START_C = 105, CODE_B = 100, CODE_C = 99, STOP = 106;

  function isDigit(c) { return c >= '0' && c <= '9'; }

  /** how many consecutive digits start at index i */
  function digitRun(s, i) {
    var n = 0;
    while (i + n < s.length && isDigit(s[i + n])) n++;
    return n;
  }

  /**
   * Encode a string into an array of Code128 code values (without checksum/stop).
   * Returns null if the string contains characters outside ASCII 32..126.
   */
  function encodeValues(text) {
    var codes = [], i = 0, mode = null;

    // choose the starting subset
    var lead = digitRun(text, 0);
    if (lead >= 4 && lead % 2 === 0) { mode = 'C'; codes.push(START_C); }
    else if (lead >= 6)             { mode = 'C'; codes.push(START_C); }
    else                            { mode = 'B'; codes.push(START_B); }

    while (i < text.length) {
      if (mode === 'C') {
        var run = digitRun(text, i);
        if (run >= 2) {
          var pairs = Math.floor(run / 2);
          for (var p = 0; p < pairs; p++) {
            codes.push(parseInt(text.substr(i, 2), 10));
            i += 2;
          }
          continue;
        }
        codes.push(CODE_B); mode = 'B';
      } else {
        var r = digitRun(text, i);
        // switching to C only pays off for 4+ digits (or a digit tail of 4+)
        if (r >= 4 && (r % 2 === 0 || r >= 6)) {
          codes.push(CODE_C); mode = 'C';
          continue;
        }
        var cc = text.charCodeAt(i);
        if (cc < 32 || cc > 126) return null;
        codes.push(cc - 32);
        i++;
      }
    }
    return codes;
  }

  /** full symbol values including checksum + stop */
  function symbolValues(text) {
    var codes = encodeValues(text);
    if (!codes || codes.length < 2) return null;
    var sum = codes[0];
    for (var i = 1; i < codes.length; i++) sum += codes[i] * i;
    codes.push(sum % 103);
    codes.push(STOP);
    return codes;
  }

  /** flatten symbol values to an array of {x,w} black bars in module units */
  function bars(text) {
    var codes = symbolValues(text);
    if (!codes) return null;
    var out = [], x = 0;
    for (var i = 0; i < codes.length; i++) {
      var pat = PATTERNS[codes[i]];
      for (var j = 0; j < pat.length; j++) {
        var w = +pat[j];
        if (j % 2 === 0) out.push({ x: x, w: w });   // even index = bar
        x += w;
      }
    }
    return { bars: out, modules: x };
  }

  /**
   * Render an SVG string.
   * opts: {height, showText, textSize, quiet, className}
   * The SVG uses a viewBox in module units so it scales to any CSS width.
   */
  function svg(text, opts) {
    opts = opts || {};
    var h        = opts.height   != null ? opts.height   : 40;
    var showText = opts.showText !== false;
    var ts       = opts.textSize != null ? opts.textSize : 9;
    var quiet    = opts.quiet    != null ? opts.quiet    : 10;

    var data = bars(String(text || ''));
    if (!data) {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 20">' +
             '<text x="50" y="14" font-size="9" text-anchor="middle" fill="#c00">invalid code</text></svg>';
    }
    var total = data.modules + quiet * 2;
    var textH = showText ? ts + 3 : 0;
    var vbH   = h + textH;
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + vbH +
            '" preserveAspectRatio="none"' + (opts.className ? ' class="' + opts.className + '"' : '') + '>' +
            '<rect width="' + total + '" height="' + vbH + '" fill="#fff"/>';
    for (var i = 0; i < data.bars.length; i++) {
      var b = data.bars[i];
      s += '<rect x="' + (b.x + quiet) + '" y="0" width="' + b.w + '" height="' + h + '" fill="#000"/>';
    }
    if (showText) {
      // preserveAspectRatio="none" would stretch the text, so draw it in its own group
      s += '</svg>';
      return s;
    }
    s += '</svg>';
    return s;
  }

  /** Barcode + human-readable code underneath, as an HTML fragment. */
  function html(text, opts) {
    opts = opts || {};
    return '<div class="bc">' +
             svg(text, { height: opts.height || 40, showText: false, quiet: opts.quiet }) +
             (opts.showText === false ? '' : '<div class="code">' + String(text).replace(/[<&>]/g, '') + '</div>') +
           '</div>';
  }

  global.Code128 = { svg: svg, html: html, bars: bars, values: symbolValues };
})(window);
