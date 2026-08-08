/* ============================================================
   Purchase / stock-in. Each line becomes a stock item with its
   own code and barcode, ready to tag.
   ============================================================ */
var Purchase = (function () {
  'use strict';

  var from = U.monthStart(U.today()), to = U.today();

  function render(root) {
    App.actions('<button class="btn primary" id="purAdd">+ New purchase</button>');

    var list = Store.purchasesOn(from, to).sort(function (a, b) { return b.date.localeCompare(a.date); });
    var tw = list.reduce(function (a, p) { return a + U.num(p.netWt); }, 0);
    var ta = list.reduce(function (a, p) { return a + U.num(p.total); }, 0);

    root.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px"><div class="row">' +
        '<div class="field"><label class="f">From</label><input type="date" id="pFrom" value="' + from + '"></div>' +
        '<div class="field"><label class="f">To</label><input type="date" id="pTo" value="' + to + '"></div>' +
        '<span class="spacer"></span>' +
        '<div style="text-align:right"><div class="hint">' + list.length + ' entries</div>' +
          '<b>' + U.wt(tw) + ' g • ' + U.rs(ta, 0) + '</b></div>' +
      '</div></div>' +
      '<div class="card"><div class="tbl-wrap">' +
        (list.length ? '<table class="tbl"><thead><tr><th>No.</th><th>Date</th><th>Supplier</th>' +
          '<th class="num">Items</th><th class="num">Gross</th><th class="num">Net</th>' +
          '<th class="num">Amount</th><th></th></tr></thead><tbody>' +
          list.map(function (p) {
            return '<tr><td><b>' + U.esc(p.no) + '</b><div class="hint">' + U.esc(p.invoiceNo || '') + '</div></td>' +
              '<td>' + U.dmy(p.date) + '</td><td>' + U.esc(p.supplier || '—') + '</td>' +
              '<td class="num">' + (p.lines || []).length + '</td>' +
              '<td class="num">' + U.wt(p.grossWt) + '</td>' +
              '<td class="num"><b>' + U.wt(p.netWt) + '</b></td>' +
              '<td class="num">' + U.rs(p.total, 0) + '</td>' +
              '<td class="num"><button class="btn sm" data-open="' + U.esc(p.id) + '">Open</button></td></tr>';
          }).join('') + '</tbody></table>'
        : '<div class="empty">No purchases in this period.</div>') +
      '</div></div>';

    U.$('#pFrom', root).onchange = function () { from = this.value; App.render(); };
    U.$('#pTo', root).onchange = function () { to = this.value; App.render(); };
    U.$('#purAdd').onclick = function () { edit(null); };
    U.on(root, 'click', '[data-open]', function (e, t) { edit(t.dataset.open); });
  }

  /* ---------------- editor ---------------- */

  function edit(id) {
    var p = id ? Store.S.purchases.filter(function (x) { return x.id === id; })[0] : null;
    var isNew = !p;
    if (isNew) {
      p = {
        id: U.uid('pu_'), no: '', date: U.today(), supplier: '', invoiceNo: '',
        notes: '', lines: [blank()], grossWt: 0, netWt: 0, total: 0, createdAt: U.stamp()
      };
    }
    var draft = JSON.parse(JSON.stringify(p));

    var body = UI.open({
      title: isNew ? 'New purchase' : 'Purchase ' + p.no,
      size: 'wide',
      html:
        '<div class="grid g4">' +
          UI.field('Date', UI.input('date', draft.date, { type: 'date' })) +
          UI.field('Supplier', UI.input('supplier', draft.supplier, { focus: true })) +
          UI.field('Supplier bill no.', UI.input('invoiceNo', draft.invoiceNo)) +
          UI.field('Purchase no.', UI.input('no', draft.no || (Store.S.settings.purchasePrefix || 'PUR') + U.pad(Store.peekCounter('purchase'), 4), { readonly: !isNew })) +
        '</div>' +
        (isNew ? '' : '<div class="hint" style="margin-top:8px">Stock items were already created from this purchase. ' +
          'Edit the individual items in Inventory; here you can change the header and totals.</div>') +
        '<div style="margin:14px 0 8px" class="row"><h3 style="font-size:14px">Items</h3>' +
          '<span class="spacer"></span>' +
          (isNew ? '<button class="btn sm" id="addLine">+ Add line</button>' : '') + '</div>' +
        '<div class="lines" id="pLines"></div>' +
        '<div class="card card-pad" style="margin-top:12px"><div class="row">' +
          '<span class="spacer"></span>' +
          '<div style="text-align:right"><div class="hint">Gross / Net weight</div>' +
            '<b id="pWt" style="font-size:16px"></b></div>' +
          '<div style="text-align:right;margin-left:18px"><div class="hint">Purchase amount</div>' +
            '<b id="pTotal" style="font-size:20px;color:var(--gold)"></b></div>' +
        '</div></div>' +
        UI.field('Notes', UI.textarea('notes', draft.notes, { rows: 2 })),
      buttons: [].concat(
        isNew ? [] : [{ label: 'Delete', cls: 'danger', close: false, act: function () { return doDelete(p); } }],
        [{ label: 'Cancel' },
         { label: isNew ? 'Save & create stock' : 'Save', cls: 'primary', act: function (b) { return save(b, p, draft, isNew); } }]
      ),
      onOpen: function (b) {
        drawLines(b, draft, isNew);
        var add = U.$('#addLine', b);
        if (add) add.onclick = function () { draft.lines.push(blank()); drawLines(b, draft, isNew); };
      }
    });
    return body;
  }

  function blank() {
    var c = Store.activeCats()[0] || {};
    return {
      name: '', categoryId: c.id, qty: 1, grossWt: '', stoneMode: 'none', stoneWt: '',
      rate: Store.rateOn(c.id, U.today()) || '', makingRate: 0, makingMode: 'per_gram',
      otherCharge: 0, itemId: '', code: ''
    };
  }

  function drawLines(b, draft, isNew) {
    var box = U.$('#pLines', b);
    box.innerHTML = draft.lines.map(function (L, i) {
      var cat = Store.catById(L.categoryId) || {};
      var c = Store.calcLine(L);
      return '<div class="line" data-i="' + i + '">' +
        '<div class="line-head"><span class="n">' + (i + 1) + '</span>' +
          '<span class="nm">' + U.esc(L.code ? L.code + ' — ' : '') + U.esc(L.name || cat.name || 'New item') + '</span>' +
          (isNew && draft.lines.length > 1 ? '<button class="btn sm danger" data-del="' + i + '">✕</button>' : '') +
        '</div>' +
        '<div class="line-grid">' +
          '<div class="field"><label class="f">Item name</label><input data-k="name" value="' + U.esc(L.name) + '"></div>' +
          '<div class="field"><label class="f">Category</label>' +
            UI.select('', L.categoryId, UI.catOptions()).replace('<select id="" name=""', '<select data-k="categoryId"') + '</div>' +
          '<div class="field"><label class="f">Pieces</label><input type="number" step="1" data-k="qty" value="' + U.esc(L.qty) + '"></div>' +
          '<div class="field"><label class="f">Gross wt (g)</label><input type="number" step="any" inputmode="decimal" data-k="grossWt" value="' + U.esc(L.grossWt) + '"></div>' +
          '<div class="field"><label class="f">Stone</label>' +
            UI.select('', L.stoneMode, [{ value: 'none', label: 'No stone' }, { value: 'incl', label: 'Included' }, { value: 'excl', label: 'Excluded' }])
              .replace('<select id="" name=""', '<select data-k="stoneMode"') + '</div>' +
          '<div class="field"><label class="f">Stone wt (g)</label><input type="number" step="any" inputmode="decimal" data-k="stoneWt" value="' + U.esc(L.stoneWt) + '"></div>' +
          '<div class="field"><label class="f">Cost rate ₹/g</label><input type="number" step="any" inputmode="decimal" data-k="rate" value="' + U.esc(L.rate) + '"></div>' +
          '<div class="field"><label class="f">Making ₹/g</label><input type="number" step="any" inputmode="decimal" data-k="makingRate" value="' + U.esc(L.makingRate) + '"></div>' +
          '<div class="field"><label class="f">Other ₹</label><input type="number" step="any" inputmode="decimal" data-k="otherCharge" value="' + U.esc(L.otherCharge) + '"></div>' +
        '</div>' +
        '<div class="line-total"><span>Net ' + U.wt3(c.netWt) + ' g &nbsp;•&nbsp; ' +
          U.money(c.rate, 2) + ' + ' + U.money(c.makingRate, 2) + ' /g</span>' +
          '<b>' + U.rs(c.total) + '</b></div>' +
        '</div>';
    }).join('');

    U.on(box, 'input', '[data-k]', function (e, t) { onEdit(b, draft, isNew, t); });
    U.on(box, 'change', '[data-k]', function (e, t) { onEdit(b, draft, isNew, t); });
    U.on(box, 'click', '[data-del]', function (e, t) {
      draft.lines.splice(+t.dataset.del, 1);
      drawLines(b, draft, isNew);
    });
    totals(b, draft);
  }

  function onEdit(b, draft, isNew, t) {
    var i = +t.closest('.line').dataset.i;
    var k = t.dataset.k;
    var L = draft.lines[i];
    L[k] = t.type === 'number' ? (t.value === '' ? '' : U.num(t.value)) : t.value;
    if (k === 'categoryId') {
      var c = Store.catById(L.categoryId) || {};
      L.rate = Store.rateOn(L.categoryId, draft.date) || L.rate;
      if (!L.name) L.name = c.name || '';
      drawLines(b, draft, isNew);
      return;
    }
    var c2 = Store.calcLine(L);
    var row = t.closest('.line').querySelector('.line-total');
    row.innerHTML = '<span>Net ' + U.wt3(c2.netWt) + ' g &nbsp;•&nbsp; ' +
      U.money(c2.rate, 2) + ' + ' + U.money(c2.makingRate, 2) + ' /g</span><b>' + U.rs(c2.total) + '</b>';
    totals(b, draft);
  }

  function totals(b, draft) {
    var g = 0, n = 0, amt = 0;
    draft.lines.forEach(function (L) {
      var c = Store.calcLine(L);
      g += c.grossWt; n += c.netWt; amt += c.total;
    });
    draft.grossWt = U.r3(g); draft.netWt = U.r3(n); draft.total = U.r2(amt);
    U.$('#pWt', b).textContent = U.wt(g) + ' g / ' + U.wt(n) + ' g';
    U.$('#pTotal', b).textContent = U.rs(amt);
  }

  function save(b, p, draft, isNew) {
    var f = UI.readForm(b);
    if (isNew && !draft.lines.some(function (L) { return U.num(L.grossWt) > 0; })) {
      UI.toast('Enter at least one item weight', 'bad');
      return false;
    }
    p.date = f.date || U.today();
    p.supplier = f.supplier;
    p.invoiceNo = f.invoiceNo;
    p.notes = f.notes;
    p.grossWt = draft.grossWt; p.netWt = draft.netWt; p.total = draft.total;

    var jobs = [];
    if (isNew) {
      p.no = Store.nextPurchaseNo();
      p.lines = draft.lines.filter(function (L) { return U.num(L.grossWt) > 0; });
      p.itemIds = [];
      p.lines.forEach(function (L) {
        var cat = Store.catById(L.categoryId) || {};
        var c = Store.calcLine(L);
        var it = {
          id: U.uid('it_'), code: Store.nextItemCode(),
          name: L.name || cat.name || 'Item', categoryId: L.categoryId,
          metal: cat.metal, purity: cat.purity, hsn: cat.hsn || '7113',
          qty: U.num(L.qty, 1) || 1,
          grossWt: U.num(L.grossWt), stoneMode: L.stoneMode || 'none', stoneWt: U.num(L.stoneWt),
          stoneDesc: '', stonePcs: '', stoneRate: '', stoneValue: '',
          makingMode: cat.makingMode || 'per_gram', makingRate: U.num(cat.making),
          purchaseValue: c.total, purchaseRate: U.num(L.rate),
          supplier: p.supplier, location: '', image: '',
          status: 'in_stock', stockDate: p.date, purchaseId: p.id,
          createdAt: U.stamp()
        };
        L.itemId = it.id; L.code = it.code;
        p.itemIds.push(it.id);
        jobs.push(Store.saveItem(it));
      });
    } else {
      p.lines = draft.lines;
    }

    return Promise.all(jobs).then(function () { return Store.savePurchase(p); }).then(function () {
      UI.toast(isNew ? p.no + ' saved — ' + (p.itemIds || []).length + ' items added to stock' : 'Saved', 'ok');
      App.render();
      if (isNew && (p.itemIds || []).length) {
        setTimeout(function () {
          UI.confirm('Print barcode tags for the ' + p.itemIds.length + ' new item(s) now?', { ok: 'Print tags' })
            .then(function (ok) {
              if (ok) Print.tags(p.itemIds.map(Store.itemById).filter(Boolean), Store.S.settings.tagFormat || 'label', 1);
            });
        }, 250);
      }
      return true;
    });
  }

  function doDelete(p) {
    return UI.confirm('Delete purchase <b>' + U.esc(p.no) + '</b>?<br>Stock items created by it that are still unsold will also be removed.',
      { ok: 'Delete', danger: true }).then(function (ok) {
      if (!ok) return false;
      var kept = 0;
      var jobs = (p.itemIds || []).map(function (id) {
        var it = Store.itemById(id);
        if (!it) return Promise.resolve();
        if (it.status === 'sold') { kept++; return Promise.resolve(); }
        return Store.delItem(id);
      });
      return Promise.all(jobs).then(function () { return Store.delPurchase(p.id); }).then(function () {
        UI.toast('Purchase deleted' + (kept ? ' (' + kept + ' sold item(s) kept)' : ''));
        UI.close(); App.render();
        return false;
      });
    });
  }

  return { title: 'Purchase / Stock In', icon: '🚚', render: render, edit: edit };
})();
