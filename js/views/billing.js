/* ============================================================
   Billing.

   Every line is priced as
       amount = weight × (rate ₹/g + making ₹/g)
   and both numbers stay editable on the line, so the counter can
   change the rate or the making charge for a single customer
   without touching the day's defaults.

   The grand total is rounded to the nearest ₹0.50.
   ============================================================ */
var Billing = (function () {
  'use strict';

  var mode = 'list';        // 'list' | 'edit'
  var draft = null;
  var listQ = '', listFrom = U.monthStart(U.today()), listTo = U.today();

  /* ================= router ================= */

  function render(root) {
    if (mode === 'edit' && draft) editor(root);
    else list(root);
  }

  /* ================= bill list ================= */

  function list(root) {
    App.actions('<button class="btn primary" id="blNew">+ New bill</button>');

    var rows = Store.S.bills.filter(function (b) {
      if (b.date < listFrom || b.date > listTo) return false;
      if (!listQ) return true;
      var s = listQ.toLowerCase();
      return (b.no + ' ' + ((b.customer || {}).name || '') + ' ' + ((b.customer || {}).phone || '')).toLowerCase().indexOf(s) >= 0;
    }).sort(function (a, b) { return (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')); });

    var amt = rows.reduce(function (a, b) { return a + (b.status === 'cancelled' ? 0 : U.num(b.grandTotal)); }, 0);
    var wtt = rows.reduce(function (a, b) { return a + (b.status === 'cancelled' ? 0 : U.num(b.netWt)); }, 0);

    root.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px"><div class="row">' +
        '<div class="searchbar"><input id="blQ" placeholder="Bill no., customer, phone…" value="' + U.esc(listQ) + '"></div>' +
        '<div class="field"><label class="f">From</label><input type="date" id="blFrom" value="' + listFrom + '"></div>' +
        '<div class="field"><label class="f">To</label><input type="date" id="blTo" value="' + listTo + '"></div>' +
        '<span class="spacer"></span>' +
        '<div style="text-align:right"><div class="hint">' + rows.length + ' bills • ' + U.wt(wtt) + ' g</div>' +
          '<b style="font-size:17px">' + U.rs(amt, 0) + '</b></div>' +
      '</div></div>' +
      '<div class="card"><div class="tbl-wrap">' +
        (rows.length ? '<table class="tbl"><thead><tr><th>Bill</th><th>Date</th><th>Customer</th>' +
          '<th class="num">Items</th><th class="num">Net wt</th><th class="num">Total</th><th></th></tr></thead><tbody>' +
          rows.map(function (b) {
            return '<tr' + (b.status === 'cancelled' ? ' style="opacity:.5"' : '') + '>' +
              '<td><b>' + U.esc(b.no) + '</b>' + (b.status === 'cancelled' ? ' <span class="tag bad">cancelled</span>' : '') + '</td>' +
              '<td>' + U.dmy(b.date) + '<div class="hint">' + U.esc(b.time || '') + '</div></td>' +
              '<td>' + U.esc((b.customer || {}).name || 'Cash') +
                '<div class="hint">' + U.esc((b.customer || {}).phone || '') + '</div></td>' +
              '<td class="num">' + (b.lines || []).length + '</td>' +
              '<td class="num">' + U.wt(b.netWt) + ' g</td>' +
              '<td class="num"><b>' + U.rs(b.grandTotal, 0) + '</b></td>' +
              '<td class="num"><button class="btn sm" data-view="' + U.esc(b.id) + '">Open</button></td></tr>';
          }).join('') + '</tbody></table>'
        : '<div class="empty">No bills in this period.</div>') +
      '</div></div>';

    var qe = U.$('#blQ', root);
    qe.oninput = U.debounce(function () { listQ = qe.value; App.render(); }, 220);
    U.$('#blFrom', root).onchange = function () { listFrom = this.value; App.render(); };
    U.$('#blTo', root).onchange = function () { listTo = this.value; App.render(); };
    U.$('#blNew').onclick = newBill;
    U.on(root, 'click', '[data-view]', function (e, t) { view(t.dataset.view); });
  }

  /* ================= new / open ================= */

  function newBill() {
    var s = Store.S.settings;
    draft = {
      id: U.uid('bl_'), no: '', date: U.today(), time: U.nowTime(),
      customer: { name: '', phone: '', address: '', gstin: '' },
      lines: [],
      discountMode: 'amount', discount: '', otherCharge: '',
      gstEnabled: s.gstEnabled, gstMode: s.gstMode, cgst: s.cgst, sgst: s.sgst, igst: s.igst,
      advance: '', paid: '', payMode: 'Cash', notes: '', terms: s.terms,
      status: 'active', createdAt: U.stamp(), _isNew: true
    };
    mode = 'edit';
    App.go('billing');
  }

  function view(id) {
    var b = Store.S.bills.filter(function (x) { return x.id === id; })[0];
    if (!b) return;
    draft = JSON.parse(JSON.stringify(b));
    draft._isNew = false;
    mode = 'edit';
    App.go('billing');
  }

  function backToList() { mode = 'list'; draft = null; App.render(); }

  /* ================= editor ================= */

  function editor(root) {
    var isNew = draft._isNew;
    App.actions(
      '<button class="btn" id="blBack">← Bills</button>' +
      (isNew ? '' : '<button class="btn" id="blPrintA4">🖨️ A4</button>' +
                    '<button class="btn" id="blPrintTh">🧾 Slip</button>') +
      '<button class="btn primary" id="blSave">' + (isNew ? 'Save & Print' : 'Save changes') + '</button>'
    );

    root.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px">' +
        '<div class="grid g4">' +
          UI.field('Bill no.', UI.input('no', draft.no || (Store.S.settings.billPrefix || 'INV') + U.pad(Store.peekCounter('bill'), 4), { readonly: !isNew, cls: 'mono' })) +
          UI.field('Date', UI.input('date', draft.date, { type: 'date' })) +
          UI.field('Customer name', UI.input('cName', draft.customer.name, { placeholder: 'Cash Customer' })) +
          UI.field('Phone', UI.input('cPhone', draft.customer.phone, { type: 'tel' })) +
        '</div>' +
        '<div class="grid g4" style="margin-top:9px">' +
          UI.field('Address', UI.input('cAddress', draft.customer.address)) +
          UI.field('Customer GSTIN', UI.input('cGstin', draft.customer.gstin)) +
          UI.field('Payment mode', UI.select('payMode', draft.payMode, [
            { value: 'Cash', label: 'Cash' }, { value: 'UPI', label: 'UPI' },
            { value: 'Card', label: 'Card' }, { value: 'Bank Transfer', label: 'Bank Transfer' },
            { value: 'Credit', label: 'Credit / Due' }
          ])) +
          UI.field('Time', UI.input('time', draft.time, { type: 'time' })) +
        '</div>' +
      '</div>' +

      '<div class="card card-pad" style="margin-bottom:12px">' +
        '<div class="row">' +
          '<div class="searchbar"><input id="scan" placeholder="Scan barcode or type item code / name, then Enter" autocomplete="off"></div>' +
          '<button class="btn" id="camScan">📷 Camera</button>' +
          '<select id="addCat" style="width:auto;max-width:230px">' +
            UI.catOptions().map(function (o) { return '<option value="' + U.esc(o.value) + '">' + U.esc(o.label) + '</option>'; }).join('') +
          '</select>' +
          '<button class="btn" id="addManual">+ Add line</button>' +
        '</div>' +
        '<div class="scan-hint">A hand scanner types straight into the box above. On a phone, press <b>📷 Camera</b> ' +
          'and point it at the tag — it keeps scanning so you can add several pieces one after another.</div>' +
        '<div id="scanResults"></div>' +
      '</div>' +

      '<div class="grid bill-split">' +
        '<div class="lines" id="blLines"></div>' +
        '<div class="card card-pad" id="totBox"></div>' +
      '</div>';

    U.$('#blBack').onclick = function () {
      if (draft._isNew && draft.lines.length) {
        UI.confirm('Discard this unsaved bill?', { ok: 'Discard', danger: true }).then(function (ok) { if (ok) backToList(); });
      } else backToList();
    };
    U.$('#blSave').onclick = function () { save(root); };
    var pa = U.$('#blPrintA4'); if (pa) pa.onclick = function () { syncHeader(root); Print.printBill(draft, 'a4'); };
    var pt = U.$('#blPrintTh'); if (pt) pt.onclick = function () { syncHeader(root); Print.printBill(draft, 'thermal'); };

    var scan = U.$('#scan', root);
    scan.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      addByCode(scan.value.trim(), root);
      scan.value = '';
      U.$('#scanResults', root).innerHTML = '';
    });
    scan.oninput = U.debounce(function () { suggest(scan.value, root); }, 200);
    U.$('#addManual', root).onclick = function () {
      draft.lines.push(Store.blankLine(U.$('#addCat', root).value, draft.date));
      drawLines(root);
    };
    U.$('#camScan', root).onclick = function () {
      Scan.open({
        title: 'Scan tags into the bill',
        continuous: true,              // keep going for the next piece
        onCode: function (code) {
          addByCode(code, root);
          return true;
        }
      });
    };
    U.on(root, 'click', '[data-pick-item]', function (e, t) {
      addItem(Store.itemById(t.dataset.pickItem), root);
      scan.value = ''; U.$('#scanResults', root).innerHTML = '';
    });

    drawLines(root);
    if (window.innerWidth > 900) scan.focus();
  }

  function suggest(text, root) {
    var box = U.$('#scanResults', root);
    var s = (text || '').trim().toLowerCase();
    if (s.length < 2) { box.innerHTML = ''; return; }
    var hits = Store.inStock().filter(function (it) {
      var cat = Store.catById(it.categoryId) || {};
      return (it.code + ' ' + (it.name || '') + ' ' + (cat.name || '')).toLowerCase().indexOf(s) >= 0;
    }).slice(0, 8);
    if (!hits.length) { box.innerHTML = '<div class="hint" style="margin-top:8px">No matching item in stock — use <b>+ Add line</b> for a loose sale.</div>'; return; }
    box.innerHTML = '<div class="tbl-wrap" style="margin-top:8px"><table class="tbl" style="min-width:0"><tbody>' +
      hits.map(function (it) {
        var cat = Store.catById(it.categoryId) || {};
        return '<tr style="cursor:pointer" data-pick-item="' + U.esc(it.id) + '">' +
          '<td>' + (it.image ? '<img class="thumb" src="' + it.image + '">' : '') + '</td>' +
          '<td><b>' + U.esc(it.name) + '</b><div class="hint mono">' + U.esc(it.code) + '</div></td>' +
          '<td><span class="tag ' + (cat.metal || '') + '">' + U.esc(cat.name || '') + '</span></td>' +
          '<td class="num">' + U.wt(it.grossWt) + ' g</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function addByCode(code, root) {
    if (!code) return;
    var it = Store.findItemByCode(code);
    if (!it) {
      var hits = Store.inStock().filter(function (x) {
        return (x.name || '').toLowerCase().indexOf(code.toLowerCase()) >= 0;
      });
      if (hits.length === 1) it = hits[0];
    }
    if (!it) { UI.toast('No item with code ' + code, 'bad'); return; }
    addItem(it, root);
  }

  function addItem(it, root) {
    if (!it) return;
    if (it.status === 'sold' && !(draft.lines || []).some(function (l) { return l.itemId === it.id; })) {
      UI.toast(it.code + ' is already marked sold', 'bad');
      return;
    }
    if (draft.lines.some(function (l) { return l.itemId === it.id; })) {
      UI.toast(it.code + ' is already on this bill', 'bad');
      return;
    }
    var L = Store.lineFromItem(it, draft.date);
    if (!L.rate) UI.toast('No rate set for ' + (Store.catById(it.categoryId) || {}).name + ' — enter it on the line', 'bad', 3200);
    draft.lines.push(L);
    drawLines(root);
    UI.toast(it.code + ' added');
  }

  /* ---------------- line rendering ---------------- */

  function drawLines(root) {
    var box = U.$('#blLines', root);
    if (!box) return;
    if (!draft.lines.length) {
      box.innerHTML = '<div class="card"><div class="empty">Scan a tag, or press <b>+ Add line</b> to bill a loose item.</div></div>';
      totals(root);
      return;
    }
    box.innerHTML = draft.lines.map(lineHtml).join('');

    U.on(box, 'input', '[data-k]', function (e, t) { onLineEdit(root, t, false); });
    U.on(box, 'change', '[data-k]', function (e, t) { onLineEdit(root, t, true); });
    U.on(box, 'click', '[data-delline]', function (e, t) {
      draft.lines.splice(+t.dataset.delline, 1);
      drawLines(root);
    });
    totals(root);
  }

  function lineHtml(L, i) {
    var cat = Store.catById(L.categoryId) || {};
    var c = Store.calcLine(L);
    var stone = L.stoneMode && L.stoneMode !== 'none';

    return '<div class="line" data-i="' + i + '">' +
      '<div class="line-head"><span class="n">' + (i + 1) + '</span>' +
        (L.image ? '<img class="thumb" src="' + L.image + '">' : '') +
        '<span class="nm">' + U.esc(L.name || cat.name || 'Item') +
          (L.code ? ' <span class="hint mono">' + U.esc(L.code) + '</span>' : '') + '</span>' +
        '<button class="btn sm danger" data-delline="' + i + '">✕</button>' +
      '</div>' +
      '<div class="line-grid">' +
        fld('Item', '<input data-k="name" value="' + U.esc(L.name) + '">') +
        fld('Category', UI.select('', L.categoryId, UI.catOptions()).replace('<select id="" name=""', '<select data-k="categoryId"')) +
        fld('Pcs', '<input type="number" step="1" min="1" data-k="qty" value="' + U.esc(L.qty || 1) + '">') +
        fld('Gross wt (g)', '<input type="number" step="any" inputmode="decimal" data-k="grossWt" value="' + U.esc(L.grossWt) + '">') +
        fld('Rate ₹/g', '<input type="number" step="any" inputmode="decimal" data-k="rate" value="' + U.esc(L.rate) + '">') +
        fld('Making', '<input type="number" step="any" inputmode="decimal" data-k="makingRate" value="' + U.esc(L.makingRate) + '">') +
        fld('Making type', UI.select('', L.makingMode || 'per_gram', [
          { value: 'per_gram', label: '₹ / gram' }, { value: 'percent', label: '% of metal' }, { value: 'fixed', label: 'Fixed ₹' }
        ]).replace('<select id="" name=""', '<select data-k="makingMode"')) +
        fld('Stone', UI.select('', L.stoneMode || 'none', [
          { value: 'none', label: 'No stone' }, { value: 'incl', label: 'Included in wt' }, { value: 'excl', label: 'Excluded (less)' }
        ]).replace('<select id="" name=""', '<select data-k="stoneMode"')) +
        (stone ? fld('Stone wt (g)', '<input type="number" step="any" inputmode="decimal" data-k="stoneWt" value="' + U.esc(L.stoneWt) + '">') : '') +
        (stone ? fld('Stone ₹/g', '<input type="number" step="any" inputmode="decimal" data-k="stoneRate" value="' + U.esc(L.stoneRate) + '">') : '') +
        (stone ? fld('Stone value ₹', '<input type="number" step="any" inputmode="decimal" data-k="stoneValue" value="' + U.esc(L.stoneValue) + '" placeholder="auto">') : '') +
        (stone ? fld('Stone detail', '<input data-k="stoneDesc" value="' + U.esc(L.stoneDesc) + '">') : '') +
        (cat.allowWastage !== false
          ? fld('Wastage %', '<input type="number" step="any" inputmode="decimal" data-k="wastage" value="' + U.esc(L.wastage) + '">')
          : '') +
        fld('Other ₹', '<input type="number" step="any" inputmode="decimal" data-k="otherCharge" value="' + U.esc(L.otherCharge) + '">') +
        fld('HUID', '<input data-k="huid" maxlength="12" class="mono" placeholder="blank = not on bill" value="' + U.esc(L.huid || '') + '">') +
      '</div>' +
      (stone ? '<div style="margin-top:8px"><label class="switch"><input type="checkbox" data-k="showStone"' +
        (L.showStone !== false ? ' checked' : '') + '> <span>Show stone weight on the bill</span></label></div>' : '') +
      '<div class="line-total">' + lineSummary(c) + '</div></div>';
  }

  /** the one-line working shown under every bill line, e.g.
   *  "2 g + 10% = 2.2 g × (₹14,350.00 + ₹100.00)   ₹31,790.00" */
  function lineSummary(c) {
    var wt = c.wastagePct
      ? U.wt3(c.netWt) + ' g + ' + c.wastagePct + '% = ' + U.wt3(c.chargeWt) + ' g'
      : U.wt3(c.netWt) + ' g';
    var mk = c.makingMode === 'per_gram'
      ? U.money(c.makingRate, 2)
      : U.money(c.chargeWt ? c.making / c.chargeWt : 0, 2);
    return '<span>' + wt + ' × (₹' + U.money(c.rate, 2) + ' + ₹' + mk + ')' +
      (c.stoneValue ? ' + stone ₹' + U.money(c.stoneValue) : '') +
      (c.other ? ' + ₹' + U.money(c.other) : '') +
      '</span><b>' + U.rs(c.total) + '</b>';
  }

  function fld(label, inner) {
    return '<div class="field"><label class="f">' + U.esc(label) + '</label>' + inner + '</div>';
  }

  function onLineEdit(root, t, isChange) {
    var wrap = t.closest('.line');
    var i = +wrap.dataset.i;
    var L = draft.lines[i];
    var k = t.dataset.k;

    if (t.type === 'checkbox') L[k] = t.checked;
    else if (t.type === 'number') L[k] = t.value === '' ? '' : U.num(t.value);
    else L[k] = t.value;

    // structural changes need the whole line redrawn
    if (k === 'categoryId') {
      var c = Store.catById(L.categoryId) || {};
      L.metal = c.metal; L.purity = c.purity;
      L.rate = Store.rateOn(L.categoryId, draft.date) || L.rate;
      L.makingRate = U.num(c.making);
      L.makingMode = c.makingMode || 'per_gram';
      if (c.allowWastage === false) L.wastage = 0;         // 24K carries no wastage
      drawLines(root); return;
    }
    if (k === 'stoneMode') {
      if (L.stoneMode === 'none') { L.stoneWt = ''; L.stoneValue = ''; L.showStone = false; }
      else if (L.stoneMode === 'incl') L.showStone = true;
      else L.showStone = false;      // excluded -> optional, off by default
      drawLines(root); return;
    }

    wrap.querySelector('.line-total').innerHTML = lineSummary(Store.calcLine(L));
    totals(root);
  }

  /* ---------------- totals panel ---------------- */

  function totals(root) {
    var box = U.$('#totBox', root);
    if (!box) return;
    var t = Store.calcBill(draft);

    box.innerHTML =
      '<h3 style="font-size:14px;margin-bottom:10px">Bill summary</h3>' +
      '<div class="grid g2" style="margin-bottom:10px">' +
        fld('Discount', '<input type="number" step="any" inputmode="decimal" id="tDisc" value="' + U.esc(draft.discount) + '">') +
        fld('Type', UI.select('', draft.discountMode, [
          { value: 'amount', label: '₹ amount' }, { value: 'percent', label: '% percent' }
        ]).replace('<select id="" name=""', '<select id="tDiscMode"')) +
      '</div>' +
      fld('Other charges ₹ (hallmark, polish…)', '<input type="number" step="any" inputmode="decimal" id="tOther" value="' + U.esc(draft.otherCharge) + '">') +
      '<fieldset style="margin:10px 0"><legend>GST — entered manually</legend>' +
        '<label class="switch" style="margin-bottom:8px"><input type="checkbox" id="tGstOn"' + (draft.gstEnabled ? ' checked' : '') + '> <span>Charge GST on this bill</span></label>' +
        '<div id="gstFields" ' + (draft.gstEnabled ? '' : 'class="hidden"') + '>' +
          fld('Type', UI.select('', draft.gstMode, [
            { value: 'cgst_sgst', label: 'CGST + SGST (within state)' },
            { value: 'igst', label: 'IGST (other state)' }
          ]).replace('<select id="" name=""', '<select id="tGstMode"')) +
          '<div class="grid g2" style="margin-top:8px">' +
            (draft.gstMode === 'igst'
              ? fld('IGST %', '<input type="number" step="any" inputmode="decimal" id="tIgst" value="' + U.esc(draft.igst) + '">')
              : fld('CGST %', '<input type="number" step="any" inputmode="decimal" id="tCgst" value="' + U.esc(draft.cgst) + '">') +
                fld('SGST %', '<input type="number" step="any" inputmode="decimal" id="tSgst" value="' + U.esc(draft.sgst) + '">')) +
          '</div>' +
        '</div>' +
      '</fieldset>' +
      '<div class="grid g2" style="margin-bottom:10px">' +
        fld('Advance adjusted ₹', '<input type="number" step="any" inputmode="decimal" id="tAdv" value="' + U.esc(draft.advance) + '">') +
        fld('Amount received ₹', '<input type="number" step="any" inputmode="decimal" id="tPaid" value="' + U.esc(draft.paid) + '">') +
      '</div>' +
      '<div class="totals">' +
        '<div class="tr"><span>Pieces / Net wt</span><b>' + t.pieces + ' • ' + U.wt3(t.netWt) + ' g</b></div>' +
        (t.stoneWt ? '<div class="tr"><span>Stone wt</span><b>' + U.wt3(t.stoneWt) + ' g</b></div>' : '') +
        '<div class="tr"><span>Sub total</span><b>' + U.money(t.subtotal) + '</b></div>' +
        (t.discount ? '<div class="tr"><span>Discount</span><b>-' + U.money(t.discount) + '</b></div>' : '') +
        (t.otherCharge ? '<div class="tr"><span>Other charges</span><b>' + U.money(t.otherCharge) + '</b></div>' : '') +
        '<div class="tr"><span>Taxable value</span><b>' + U.money(t.taxable) + '</b></div>' +
        (t.cgstAmt ? '<div class="tr"><span>CGST ' + U.num(draft.cgst) + '%</span><b>' + U.money(t.cgstAmt) + '</b></div>' : '') +
        (t.sgstAmt ? '<div class="tr"><span>SGST ' + U.num(draft.sgst) + '%</span><b>' + U.money(t.sgstAmt) + '</b></div>' : '') +
        (t.igstAmt ? '<div class="tr"><span>IGST ' + U.num(draft.igst) + '%</span><b>' + U.money(t.igstAmt) + '</b></div>' : '') +
        '<div class="tr"><span>Round off (₹0.50)</span><b>' + (t.roundOff >= 0 ? '+' : '') + U.money(t.roundOff) + '</b></div>' +
        '<div class="grand"><span>GRAND TOTAL</span><b>' + U.rs(t.grandTotal) + '</b></div>' +
        ((t.advance || t.paid) ? '<div class="tr" style="margin-top:6px"><span>Balance due</span><b>' + U.money(t.balance) + '</b></div>' : '') +
      '</div>' +
      '<div class="hint" style="margin-top:8px">' + U.esc(U.inWords(t.grandTotal)) + '</div>' +
      '<div style="margin-top:10px">' + fld('Note on bill', '<input id="tNotes" value="' + U.esc(draft.notes) + '">') + '</div>';

    var bind = function (id, key, isNum) {
      var el = U.$('#' + id, box);
      if (!el) return;
      el.oninput = el.onchange = function () {
        draft[key] = isNum ? (this.value === '' ? '' : U.num(this.value)) : this.value;
        if (key === 'gstMode') { totals(root); return; }
        totals(root);
      };
    };
    bind('tDisc', 'discount', true); bind('tDiscMode', 'discountMode');
    bind('tOther', 'otherCharge', true);
    bind('tCgst', 'cgst', true); bind('tSgst', 'sgst', true); bind('tIgst', 'igst', true);
    bind('tGstMode', 'gstMode');
    bind('tAdv', 'advance', true); bind('tPaid', 'paid', true);
    bind('tNotes', 'notes');
    var gOn = U.$('#tGstOn', box);
    if (gOn) gOn.onchange = function () { draft.gstEnabled = this.checked; totals(root); };
  }

  /* ---------------- save ---------------- */

  function syncHeader(root) {
    var g = function (id) { var e = U.$('#' + id, root); return e ? e.value : ''; };
    draft.date = g('date') || U.today();
    draft.time = g('time') || draft.time;
    draft.payMode = g('payMode');
    draft.customer = {
      name: g('cName'), phone: g('cPhone'), address: g('cAddress'), gstin: g('cGstin')
    };
    if (draft._isNew) draft.no = g('no');
  }

  function save(root) {
    syncHeader(root);
    if (!draft.lines.length) { UI.toast('Add at least one item', 'bad'); return; }
    var bad = draft.lines.filter(function (L) { return !U.num(L.grossWt); });
    if (bad.length) { UI.toast('Every line needs a weight', 'bad'); return; }

    var t = Store.calcBill(draft);
    var isNew = draft._isNew;
    if (isNew) {
      var typed = (draft.no || '').trim();
      var auto = (Store.S.settings.billPrefix || 'INV') + U.pad(Store.peekCounter('bill'), 4);
      draft.no = typed && typed !== auto ? typed : Store.nextBillNo();
    }

    var bill = JSON.parse(JSON.stringify(draft));
    delete bill._isNew;
    bill.lines.forEach(function (L) { delete L._c; });
    Object.assign(bill, {
      subtotal: t.subtotal, discountAmt: t.discount, taxable: t.taxable,
      cgstAmt: t.cgstAmt, sgstAmt: t.sgstAmt, igstAmt: t.igstAmt, gstTotal: t.gstTotal,
      roundOff: t.roundOff, grandTotal: t.grandTotal, balance: t.balance,
      grossWt: t.grossWt, netWt: t.netWt, stoneWt: t.stoneWt, pieces: t.pieces,
      updatedAt: U.stamp()
    });

    // stock: mark billed items sold, release any that were taken off the bill
    var prev = Store.S.bills.filter(function (x) { return x.id === bill.id; })[0];
    var nowIds = bill.lines.map(function (L) { return L.itemId; }).filter(Boolean);
    var wasIds = prev ? (prev.lines || []).map(function (L) { return L.itemId; }).filter(Boolean) : [];
    var jobs = [];
    nowIds.forEach(function (id) { jobs.push(Inventory.markSold(id, bill.id, bill.date)); });
    wasIds.forEach(function (id) { if (nowIds.indexOf(id) < 0) jobs.push(Inventory.markUnsold(id)); });

    Promise.all(jobs).then(function () { return Store.saveBill(bill); }).then(function () {
      UI.toast('Bill ' + bill.no + ' saved — ' + U.rs(bill.grandTotal), 'ok', 3000);
      draft = JSON.parse(JSON.stringify(bill));
      draft._isNew = false;
      App.refreshChrome();
      if (isNew) askPrint(bill); else App.render();
    }).catch(function (e) {
      UI.toast(e.message || 'Could not save', 'bad');
    });
  }

  function askPrint(bill) {
    UI.open({
      title: 'Bill ' + bill.no + ' saved',
      size: 'narrow',
      html: '<div style="text-align:center;padding:6px 0">' +
        '<div style="font-size:30px;font-weight:700;color:var(--gold)">' + U.rs(bill.grandTotal) + '</div>' +
        '<div class="hint" style="margin-top:4px">' + U.esc(U.inWords(bill.grandTotal)) + '</div></div>',
      buttons: [
        { label: 'Done', act: function () { backToList(); return true; } },
        { label: '🧾 Thermal slip', close: false, act: function () { Print.printBill(bill, 'thermal'); return false; } },
        { label: '🖨️ A4 Invoice', cls: 'primary', close: false, act: function () { Print.printBill(bill, 'a4'); return false; } }
      ]
    });
  }

  function cancelBill(bill) {
    return UI.confirm('Cancel bill <b>' + U.esc(bill.no) + '</b>? Items on it go back into stock.',
      { ok: 'Cancel bill', danger: true }).then(function (ok) {
      if (!ok) return false;
      var jobs = (bill.lines || []).map(function (L) { return L.itemId ? Inventory.markUnsold(L.itemId) : Promise.resolve(); });
      bill.status = 'cancelled';
      return Promise.all(jobs).then(function () { return Store.saveBill(bill); }).then(function () {
        UI.toast('Bill cancelled');
        backToList();
        return true;
      });
    });
  }

  return {
    title: 'Billing', icon: '🧾', render: render,
    newBill: newBill, view: view, cancelBill: cancelBill,
    /** the bill being edited — used when an order is carried into billing */
    _draft: function () { return draft; },
    reset: function () { mode = 'list'; draft = null; }
  };
})();
