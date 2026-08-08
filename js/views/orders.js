/* ============================================================
   Orders — customer orders / bespoke work, with weights, an
   estimate priced the same way as a bill, and reference photos
   the customer brings in.
   ============================================================ */
var Orders = (function () {
  'use strict';

  var fStatus = 'open';

  var STATUSES = [
    { value: 'pending', label: 'Pending' },
    { value: 'in_progress', label: 'In progress' },
    { value: 'ready', label: 'Ready' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'cancelled', label: 'Cancelled' }
  ];

  /** same maths as a bill, plus the advance the customer paid */
  function totals(order) {
    var t = Store.calcBill({
      lines: order.items || [],
      discountMode: order.discountMode, discount: order.discount,
      otherCharge: order.otherCharge,
      gstEnabled: order.gstEnabled, gstMode: order.gstMode,
      cgst: order.cgst, sgst: order.sgst, igst: order.igst,
      advance: order.advance
    });
    return t;
  }

  /* ================= list ================= */

  function render(root) {
    App.actions('<button class="btn primary" id="odNew">+ New order</button>');

    var today = U.today();
    var list = Store.S.orders.filter(function (o) {
      if (fStatus === 'open') return o.status !== 'delivered' && o.status !== 'cancelled';
      if (fStatus === 'all') return true;
      return o.status === fStatus;
    }).sort(function (a, b) { return (a.dueDate || '9999').localeCompare(b.dueDate || '9999'); });

    var adv = list.reduce(function (a, o) { return a + U.num(o.advance); }, 0);
    var val = list.reduce(function (a, o) { return a + U.num(o.grandTotal); }, 0);

    root.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px"><div class="row">' +
        '<div class="seg" id="odSeg">' +
          ['open', 'pending', 'in_progress', 'ready', 'delivered', 'all'].map(function (s) {
            var lbl = s === 'open' ? 'Open' : s === 'all' ? 'All' : (STATUSES.filter(function (x) { return x.value === s; })[0] || {}).label;
            return '<button data-s="' + s + '"' + (fStatus === s ? ' class="on"' : '') + '>' + lbl + '</button>';
          }).join('') +
        '</div>' +
        '<span class="spacer"></span>' +
        '<div style="text-align:right"><div class="hint">' + list.length + ' orders • advance ' + U.rs(adv, 0) + '</div>' +
          '<b>' + U.rs(val, 0) + '</b></div>' +
      '</div></div>' +
      '<div class="card"><div class="tbl-wrap">' +
        (list.length ? '<table class="tbl"><thead><tr><th style="width:52px"></th><th>Order</th><th>Customer</th>' +
          '<th>Delivery</th><th class="num">Est. wt</th><th class="num">Estimate</th>' +
          '<th class="num">Balance</th><th>Status</th><th></th></tr></thead><tbody>' +
          list.map(function (o) {
            var late = o.dueDate && o.dueDate < today && o.status !== 'delivered' && o.status !== 'cancelled';
            var img = (o.refImages || [])[0];
            return '<tr>' +
              '<td>' + (img ? '<img class="thumb" src="' + img + '">' : '<div class="thumb"></div>') + '</td>' +
              '<td><b>' + U.esc(o.no) + '</b><div class="hint">' + U.dmy(o.date) + '</div></td>' +
              '<td>' + U.esc((o.customer || {}).name || '') +
                '<div class="hint">' + U.esc((o.customer || {}).phone || '') + '</div></td>' +
              '<td>' + (o.dueDate ? '<span class="tag ' + (late ? 'bad' : '') + '">' + U.dmy(o.dueDate) + '</span>' : '—') + '</td>' +
              '<td class="num">' + U.wt(o.grossWt) + ' g</td>' +
              '<td class="num">' + U.rs(o.grandTotal, 0) + '</td>' +
              '<td class="num">' + U.rs(o.balance, 0) + '</td>' +
              '<td><span class="tag ' + (o.status === 'ready' ? 'ok' : o.status === 'cancelled' ? 'bad' : '') + '">' +
                U.esc((o.status || 'pending').replace(/_/g, ' ')) + '</span></td>' +
              '<td class="num"><button class="btn sm" data-open="' + U.esc(o.id) + '">Open</button></td></tr>';
          }).join('') + '</tbody></table>'
        : '<div class="empty">No orders here.</div>') +
      '</div></div>';

    U.on(root, 'click', '#odSeg button', function (e, t) { fStatus = t.dataset.s; App.render(); });
    U.$('#odNew').onclick = function () { edit(null); };
    U.on(root, 'click', '[data-open]', function (e, t) { edit(t.dataset.open); });
  }

  /* ================= editor ================= */

  function blankItem() {
    var c = Store.activeCats()[0] || {};
    return {
      name: '', categoryId: c.id, qty: 1, grossWt: '', stoneMode: 'none', stoneWt: '',
      stoneDesc: '', stoneRate: '', stoneValue: '', size: '',
      rate: Store.rateOn(c.id, U.today()) || '',
      makingMode: c.makingMode || 'per_gram', makingRate: U.num(c.making),
      otherCharge: '', notes: ''
    };
  }

  function edit(id) {
    var o = id ? Store.S.orders.filter(function (x) { return x.id === id; })[0] : null;
    var isNew = !o;
    var s = Store.S.settings;
    if (isNew) {
      o = {
        id: U.uid('od_'), no: '', date: U.today(), dueDate: U.addDays(U.today(), 10),
        customer: { name: '', phone: '', address: '' },
        items: [blankItem()], refImages: [], notes: '',
        discountMode: 'amount', discount: '', otherCharge: '',
        gstEnabled: s.gstEnabled, gstMode: s.gstMode, cgst: s.cgst, sgst: s.sgst, igst: s.igst,
        advance: '', status: 'pending', createdAt: U.stamp()
      };
    }
    var d = JSON.parse(JSON.stringify(o));
    d.items = d.items && d.items.length ? d.items : [blankItem()];
    d.refImages = d.refImages || [];

    var body = UI.open({
      title: isNew ? 'New order' : 'Order ' + o.no,
      size: 'wide',
      html:
        '<div class="grid g4">' +
          UI.field('Order no.', UI.input('no', d.no || (s.orderPrefix || 'ORD') + U.pad(Store.peekCounter('order'), 4), { readonly: !isNew, cls: 'mono' })) +
          UI.field('Order date', UI.input('date', d.date, { type: 'date' })) +
          UI.field('Delivery date', UI.input('dueDate', d.dueDate, { type: 'date' })) +
          UI.field('Status', UI.select('status', d.status, STATUSES)) +
        '</div>' +
        '<div class="grid g3" style="margin-top:9px">' +
          UI.field('Customer name', UI.input('cName', d.customer.name, { focus: true })) +
          UI.field('Phone', UI.input('cPhone', d.customer.phone, { type: 'tel' })) +
          UI.field('Address', UI.input('cAddress', d.customer.address)) +
        '</div>' +

        '<div class="row" style="margin:14px 0 8px"><h3 style="font-size:14px">Order items</h3>' +
          '<span class="spacer"></span><button class="btn sm" id="odAddLine">+ Add item</button></div>' +
        '<div class="lines" id="odLines"></div>' +

        '<div class="grid g2" style="margin-top:12px">' +
          '<fieldset><legend>Reference images</legend>' +
            UI.imagePickerHtml('odImg', { text: 'Add reference photo (design, sample, screenshot)', multiple: true }) +
            '<div class="hint" style="margin-top:6px">Up to 6 photos. They print on the order sheet.</div>' +
          '</fieldset>' +
          '<fieldset><legend>Estimate</legend>' +
            '<div class="grid g2">' +
              UI.field('Discount ₹', UI.numInput('discount', d.discount)) +
              UI.field('Other charges ₹', UI.numInput('otherCharge', d.otherCharge)) +
            '</div>' +
            '<div style="margin:8px 0">' + UI.check('gstEnabled', d.gstEnabled, 'Add GST to the estimate') + '</div>' +
            '<div class="grid g2">' +
              UI.field('CGST %', UI.numInput('cgst', d.cgst)) +
              UI.field('SGST %', UI.numInput('sgst', d.sgst)) +
            '</div>' +
            UI.field('Advance received ₹', UI.numInput('advance', d.advance)) +
            '<div class="totals" id="odTotals" style="margin-top:10px"></div>' +
          '</fieldset>' +
        '</div>' +
        '<div style="margin-top:12px">' + UI.field('Notes / special instructions', UI.textarea('notes', d.notes, { rows: 2 })) + '</div>',

      buttons: [].concat(
        isNew ? [] : [{ label: 'Delete', cls: 'danger', close: false, act: function () { return doDelete(o); } }],
        isNew ? [] : [{ label: '🖨️ Print order', close: false, act: function (b) { collect(b, d, pick); Print.printOrder(d); return false; } }],
        isNew ? [] : [{ label: '→ Make bill', close: false, act: function (b) { collect(b, d, pick); return toBill(d); } }],
        [{ label: 'Cancel' },
         { label: isNew ? 'Create order' : 'Save', cls: 'primary', act: function (b) { return save(b, o, d, isNew, pick); } }]
      ),
      onOpen: function (b) {
        drawLines(b, d);
        U.$('#odAddLine', b).onclick = function () { d.items.push(blankItem()); drawLines(b, d); };
        U.$$('#discount,#otherCharge,#cgst,#sgst,#advance,#gstEnabled', b).forEach(function (el) {
          el.addEventListener('input', function () { collect(b, d, null); drawTotals(b, d); });
          el.addEventListener('change', function () { collect(b, d, null); drawTotals(b, d); });
        });
        drawTotals(b, d);
      }
    });

    var pick = UI.bindImagePicker(body, 'odImg', {
      initial: d.refImages, max: 6, size: 800,
      onChange: function (l) { d.refImages = l; }
    });
  }

  function drawLines(b, d) {
    var box = U.$('#odLines', b);
    box.innerHTML = d.items.map(function (L, i) {
      var cat = Store.catById(L.categoryId) || {};
      var c = Store.calcLine(L);
      var stone = L.stoneMode && L.stoneMode !== 'none';
      return '<div class="line" data-i="' + i + '">' +
        '<div class="line-head"><span class="n">' + (i + 1) + '</span>' +
          '<span class="nm">' + U.esc(L.name || cat.name || 'Item') + '</span>' +
          (d.items.length > 1 ? '<button class="btn sm danger" data-del="' + i + '">✕</button>' : '') + '</div>' +
        '<div class="line-grid">' +
          f('Description', '<input data-k="name" value="' + U.esc(L.name) + '">') +
          f('Category', UI.select('', L.categoryId, UI.catOptions()).replace('<select id="" name=""', '<select data-k="categoryId"')) +
          f('Pcs', '<input type="number" step="1" min="1" data-k="qty" value="' + U.esc(L.qty || 1) + '">') +
          f('Est. weight (g)', '<input type="number" step="any" inputmode="decimal" data-k="grossWt" value="' + U.esc(L.grossWt) + '">') +
          f('Rate ₹/g', '<input type="number" step="any" inputmode="decimal" data-k="rate" value="' + U.esc(L.rate) + '">') +
          f('Making ₹/g', '<input type="number" step="any" inputmode="decimal" data-k="makingRate" value="' + U.esc(L.makingRate) + '">') +
          f('Stone', UI.select('', L.stoneMode || 'none', [
            { value: 'none', label: 'No stone' }, { value: 'incl', label: 'Included' }, { value: 'excl', label: 'Excluded' }
          ]).replace('<select id="" name=""', '<select data-k="stoneMode"')) +
          (stone ? f('Stone wt (g)', '<input type="number" step="any" inputmode="decimal" data-k="stoneWt" value="' + U.esc(L.stoneWt) + '">') : '') +
          (stone ? f('Stone value ₹', '<input type="number" step="any" inputmode="decimal" data-k="stoneValue" value="' + U.esc(L.stoneValue) + '" placeholder="auto">') : '') +
          (stone ? f('Stone detail', '<input data-k="stoneDesc" value="' + U.esc(L.stoneDesc) + '">') : '') +
          f('Size', '<input data-k="size" value="' + U.esc(L.size || '') + '">') +
          f('Item note', '<input data-k="notes" value="' + U.esc(L.notes || '') + '">') +
        '</div>' +
        '<div class="line-total"><span>' + U.wt3(c.netWt) + ' g × (₹' + U.money(c.rate, 2) + ' + ₹' + U.money(c.makingRate, 2) + ')</span>' +
          '<b>' + U.rs(c.total) + '</b></div>' +
        '</div>';
    }).join('');

    var upd = function (e, t) {
      var wrap = t.closest('.line'), i = +wrap.dataset.i, L = d.items[i], k = t.dataset.k;
      L[k] = t.type === 'number' ? (t.value === '' ? '' : U.num(t.value)) : t.value;
      if (k === 'categoryId') {
        var c = Store.catById(L.categoryId) || {};
        L.rate = Store.rateOn(L.categoryId, d.date) || L.rate;
        L.makingRate = U.num(c.making); L.makingMode = c.makingMode || 'per_gram';
        if (!L.name) L.name = c.name || '';
        drawLines(b, d); drawTotals(b, d); return;
      }
      if (k === 'stoneMode') { drawLines(b, d); drawTotals(b, d); return; }
      var cc = Store.calcLine(L);
      wrap.querySelector('.line-total').innerHTML =
        '<span>' + U.wt3(cc.netWt) + ' g × (₹' + U.money(cc.rate, 2) + ' + ₹' + U.money(cc.makingRate, 2) + ')</span>' +
        '<b>' + U.rs(cc.total) + '</b>';
      drawTotals(b, d);
    };
    U.on(box, 'input', '[data-k]', upd);
    U.on(box, 'change', '[data-k]', upd);
    U.on(box, 'click', '[data-del]', function (e, t) {
      d.items.splice(+t.dataset.del, 1);
      drawLines(b, d); drawTotals(b, d);
    });
    drawTotals(b, d);
  }

  function f(label, inner) {
    return '<div class="field"><label class="f">' + U.esc(label) + '</label>' + inner + '</div>';
  }

  function drawTotals(b, d) {
    var t = totals(d);
    var box = U.$('#odTotals', b);
    if (!box) return;
    box.innerHTML =
      '<div class="tr"><span>Estimated weight</span><b>' + U.wt3(t.netWt) + ' g</b></div>' +
      '<div class="tr"><span>Sub total</span><b>' + U.money(t.subtotal) + '</b></div>' +
      (t.discount ? '<div class="tr"><span>Discount</span><b>-' + U.money(t.discount) + '</b></div>' : '') +
      (t.gstTotal ? '<div class="tr"><span>GST</span><b>' + U.money(t.gstTotal) + '</b></div>' : '') +
      (t.roundOff ? '<div class="tr"><span>Round off</span><b>' + (t.roundOff > 0 ? '+' : '') + U.money(t.roundOff) + '</b></div>' : '') +
      '<div class="grand"><span>ESTIMATE</span><b>' + U.rs(t.grandTotal) + '</b></div>' +
      '<div class="tr" style="margin-top:6px"><span>Advance</span><b>-' + U.money(t.advance) + '</b></div>' +
      '<div class="tr"><span>Balance on delivery</span><b>' + U.money(t.balance) + '</b></div>';
  }

  function collect(b, d, pick) {
    var fm = UI.readForm(b);
    d.date = fm.date || U.today();
    d.dueDate = fm.dueDate;
    d.status = fm.status;
    d.customer = { name: fm.cName, phone: fm.cPhone, address: fm.cAddress };
    d.discount = fm.discount; d.otherCharge = fm.otherCharge;
    d.gstEnabled = !!fm.gstEnabled; d.cgst = fm.cgst; d.sgst = fm.sgst;
    d.advance = fm.advance; d.notes = fm.notes;
    if (!d.no) d.no = fm.no;
    if (pick) d.refImages = pick.get();
    return d;
  }

  function save(b, o, d, isNew, pick) {
    collect(b, d, pick);
    if (!d.customer.name) { UI.toast('Enter the customer name', 'bad'); return false; }
    if (!d.items.some(function (L) { return U.num(L.grossWt) > 0 || L.name; })) {
      UI.toast('Add at least one item', 'bad'); return false;
    }
    var t = totals(d);
    Object.assign(o, d, {
      no: isNew ? Store.nextOrderNo() : o.no,
      subtotal: t.subtotal, gstTotal: t.gstTotal, roundOff: t.roundOff,
      grandTotal: t.grandTotal, advance: U.num(d.advance), balance: t.balance,
      grossWt: t.grossWt, netWt: t.netWt,
      updatedAt: U.stamp()
    });
    o.items.forEach(function (L) { delete L._c; });
    return Store.saveOrder(o).then(function () {
      UI.toast(isNew ? 'Order ' + o.no + ' created' : 'Order saved', 'ok');
      App.render();
      return true;
    });
  }

  function doDelete(o) {
    return UI.confirm('Delete order <b>' + U.esc(o.no) + '</b>?', { ok: 'Delete', danger: true }).then(function (ok) {
      if (!ok) return false;
      return Store.delOrder(o.id).then(function () {
        UI.toast('Order deleted'); UI.close(); App.render(); return false;
      });
    });
  }

  /** carry an order straight into the billing screen */
  function toBill(d) {
    var s = Store.S.settings;
    UI.close();
    App.go('billing');
    setTimeout(function () {
      Billing.newBill();
      setTimeout(function () {
        var b = Billing._draft();
        if (!b) return;
        b.customer = { name: d.customer.name, phone: d.customer.phone, address: d.customer.address, gstin: '' };
        b.lines = (d.items || []).map(function (L) {
          var c = Store.catById(L.categoryId) || {};
          return {
            itemId: '', code: '', name: L.name || c.name || 'Item', categoryId: L.categoryId,
            metal: c.metal, purity: c.purity, huid: '',
            wastage: U.num(L.wastage),
            qty: L.qty || 1, grossWt: L.grossWt,
            stoneMode: L.stoneMode || 'none', stoneWt: L.stoneWt, stoneDesc: L.stoneDesc,
            stoneRate: L.stoneRate, stoneValue: L.stoneValue,
            showStone: L.stoneMode === 'incl',
            rate: Store.rateOn(L.categoryId, U.today()) || L.rate,
            makingMode: L.makingMode || 'per_gram', makingRate: L.makingRate,
            otherCharge: L.otherCharge || 0, image: ''
          };
        });
        b.advance = U.num(d.advance);
        b.notes = 'Against order ' + d.no;
        b.orderId = d.id;
        App.render();
        UI.toast('Order loaded — rates refreshed to today', 'ok', 3000);
      }, 60);
    }, 40);
    return false;
  }

  return { title: 'Orders', icon: '📝', render: render, edit: edit, totals: totals };
})();
