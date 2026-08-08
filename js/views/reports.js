/* ============================================================
   Reports — the daily sale / purchase / stock statement, plus
   the sales and purchase registers and a GST summary.
   ============================================================ */
var Reports = (function () {
  'use strict';

  var from = U.today(), to = U.today(), tab = 'stock';

  function catOf(x) { return Store.catById(x.categoryId) || {}; }

  /** net weight of one item or bill line, honouring the stone rule */
  function netOf(x) {
    var g = U.num(x.grossWt);
    var s = x.stoneMode && x.stoneMode !== 'none' ? U.num(x.stoneWt) : 0;
    return x.stoneMode === 'excl' ? U.r3(Math.max(0, g - s)) : U.r3(g);
  }

  function build() {
    var prevDay = U.addDays(from, -1);
    var opening = Store.stockAsOf(prevDay);
    var closing = Store.stockAsOf(to);

    var purchased = Store.S.items.filter(function (it) {
      var d = it.stockDate || String(it.createdAt || '').slice(0, 10);
      return d >= from && d <= to && it.status !== 'returned_supplier';
    });

    var bills = Store.billsOn(from, to);
    var soldLines = [];
    bills.forEach(function (b) {
      (b.lines || []).forEach(function (L) {
        var c = L._c || Store.calcLine(L);
        soldLines.push({ line: L, calc: c, bill: b });
      });
    });

    var rows = Store.activeCats().map(function (c) {
      var op = opening.filter(function (i) { return i.categoryId === c.id; });
      var pu = purchased.filter(function (i) { return i.categoryId === c.id; });
      var cl = closing.filter(function (i) { return i.categoryId === c.id; });
      var so = soldLines.filter(function (x) { return x.line.categoryId === c.id; });

      var sum = function (list) {
        return list.reduce(function (a, i) {
          a.qty += U.num(i.qty, 1); a.wt += netOf(i); a.val += U.num(i.purchaseValue); return a;
        }, { qty: 0, wt: 0, val: 0 });
      };
      var o = sum(op), p = sum(pu), k = sum(cl);
      var s = so.reduce(function (a, x) {
        a.qty += U.num(x.line.qty, 1); a.wt += x.calc.netWt; a.val += x.calc.total; return a;
      }, { qty: 0, wt: 0, val: 0 });

      return { cat: c, open: o, pur: p, sold: s, close: k };
    }).filter(function (r) {
      return r.open.qty || r.pur.qty || r.sold.qty || r.close.qty;
    });

    var purchases = Store.purchasesOn(from, to);
    var totals = {
      billCount: bills.length,
      saleAmt: bills.reduce(function (a, b) { return a + U.num(b.grandTotal); }, 0),
      saleTaxable: bills.reduce(function (a, b) { return a + U.num(b.taxable); }, 0),
      saleGst: bills.reduce(function (a, b) { return a + U.num(b.gstTotal); }, 0),
      saleWt: bills.reduce(function (a, b) { return a + U.num(b.netWt); }, 0),
      purAmt: purchases.reduce(function (a, p) { return a + U.num(p.total); }, 0),
      purWt: purchases.reduce(function (a, p) { return a + U.num(p.netWt); }, 0),
      purCount: purchases.length
    };

    return { rows: rows, bills: bills, purchases: purchases, totals: totals, opening: opening, closing: closing };
  }

  /* ================= view ================= */

  function render(root) {
    App.actions(
      '<button class="btn" id="rpToday">Today</button>' +
      '<button class="btn" id="rpMonth">This month</button>' +
      '<button class="btn" id="rpCsv">⬇ CSV</button>' +
      '<button class="btn primary" id="rpPrint">🖨️ Print</button>'
    );

    var d = build();
    var t = d.totals;
    var stock = Store.sumWt(d.closing);
    var goldClose = Store.sumWt(d.closing.filter(function (i) { return catOf(i).metal === 'gold'; }));
    var silvClose = Store.sumWt(d.closing.filter(function (i) { return catOf(i).metal === 'silver'; }));

    root.innerHTML =
      '<div class="card card-pad" style="margin-bottom:12px"><div class="row">' +
        '<div class="field"><label class="f">From</label><input type="date" id="rFrom" value="' + from + '"></div>' +
        '<div class="field"><label class="f">To</label><input type="date" id="rTo" value="' + to + '"></div>' +
        '<div class="seg" id="rTabs" style="margin-left:auto">' +
          '<button data-t="stock"' + (tab === 'stock' ? ' class="on"' : '') + '>Stock</button>' +
          '<button data-t="sales"' + (tab === 'sales' ? ' class="on"' : '') + '>Sales</button>' +
          '<button data-t="purchase"' + (tab === 'purchase' ? ' class="on"' : '') + '>Purchase</button>' +
          '<button data-t="gst"' + (tab === 'gst' ? ' class="on"' : '') + '>GST</button>' +
        '</div>' +
      '</div></div>' +

      '<div class="grid g4" style="margin-bottom:12px">' +
        '<div class="stat"><div class="lbl">Sales</div><div class="val">' + U.rs(t.saleAmt, 0) + '</div>' +
          '<div class="sub">' + t.billCount + ' bills • ' + U.wt(t.saleWt) + ' g</div></div>' +
        '<div class="stat"><div class="lbl">Purchases</div><div class="val">' + U.rs(t.purAmt, 0) + '</div>' +
          '<div class="sub">' + t.purCount + ' entries • ' + U.wt(t.purWt) + ' g</div></div>' +
        '<div class="stat gold"><div class="lbl">Closing Gold</div><div class="val">' + U.wt(goldClose.net) + ' g</div>' +
          '<div class="sub">' + goldClose.qty + ' pieces</div></div>' +
        '<div class="stat silver"><div class="lbl">Closing Silver</div><div class="val">' + U.wt(silvClose.net) + ' g</div>' +
          '<div class="sub">' + silvClose.qty + ' pieces</div></div>' +
      '</div>' +

      '<div class="card" id="rpBody">' + panel(tab, d) + '</div>';

    U.$('#rFrom', root).onchange = function () { from = this.value; if (to < from) to = from; App.render(); };
    U.$('#rTo', root).onchange = function () { to = this.value; if (from > to) from = to; App.render(); };
    U.on(root, 'click', '#rTabs button', function (e, x) { tab = x.dataset.t; App.render(); });
    U.$('#rpToday').onclick = function () { from = to = U.today(); App.render(); };
    U.$('#rpMonth').onclick = function () { from = U.monthStart(U.today()); to = U.today(); App.render(); };
    U.$('#rpCsv').onclick = function () { exportCsv(d); };
    U.$('#rpPrint').onclick = function () { printReport(d); };
    U.on(root, 'click', '[data-bill]', function (e, x) { Billing.view(x.dataset.bill); App.go('billing'); });
    U.on(root, 'click', '[data-pur]', function (e, x) { App.go('purchase'); setTimeout(function () { Purchase.edit(x.dataset.pur); }, 40); });
  }

  function panel(which, d) {
    if (which === 'sales') return salesPanel(d);
    if (which === 'purchase') return purchasePanel(d);
    if (which === 'gst') return gstPanel(d);
    return stockPanel(d);
  }

  /* ---------------- stock statement ---------------- */

  function stockPanel(d) {
    if (!d.rows.length) return '<div class="empty">No stock movement in this period.</div>';
    var tot = { o: { qty: 0, wt: 0 }, p: { qty: 0, wt: 0, val: 0 }, s: { qty: 0, wt: 0, val: 0 }, c: { qty: 0, wt: 0 } };
    var body = d.rows.map(function (r) {
      tot.o.qty += r.open.qty; tot.o.wt += r.open.wt;
      tot.p.qty += r.pur.qty; tot.p.wt += r.pur.wt; tot.p.val += r.pur.val;
      tot.s.qty += r.sold.qty; tot.s.wt += r.sold.wt; tot.s.val += r.sold.val;
      tot.c.qty += r.close.qty; tot.c.wt += r.close.wt;
      return '<tr><td><b>' + U.esc(r.cat.name) + '</b>' +
        '<div class="hint">' + U.esc(r.cat.metal) + (r.cat.purity !== '—' ? ' • ' + U.esc(r.cat.purity) : '') + '</div></td>' +
        '<td class="num">' + r.open.qty + '</td><td class="num">' + U.wt(r.open.wt) + '</td>' +
        '<td class="num">' + r.pur.qty + '</td><td class="num">' + U.wt(r.pur.wt) + '</td>' +
        '<td class="num">' + r.sold.qty + '</td><td class="num">' + U.wt(r.sold.wt) + '</td>' +
        '<td class="num">' + U.money(r.sold.val, 0) + '</td>' +
        '<td class="num"><b>' + r.close.qty + '</b></td><td class="num"><b>' + U.wt(r.close.wt) + '</b></td></tr>';
    }).join('');

    return '<div class="card-head"><h3>Stock statement — ' + U.dmy(from) + (from === to ? '' : ' to ' + U.dmy(to)) + '</h3>' +
      '<span class="hint">Weights are net (stone deducted where it is excluded)</span></div>' +
      '<div class="tbl-wrap"><table class="tbl"><thead><tr>' +
        '<th rowspan="2">Category</th><th colspan="2" class="num">Opening</th><th colspan="2" class="num">Purchase</th>' +
        '<th colspan="3" class="num">Sale</th><th colspan="2" class="num">Closing</th></tr>' +
        '<tr><th class="num">Pcs</th><th class="num">g</th><th class="num">Pcs</th><th class="num">g</th>' +
        '<th class="num">Pcs</th><th class="num">g</th><th class="num">₹</th>' +
        '<th class="num">Pcs</th><th class="num">g</th></tr></thead>' +
      '<tbody>' + body + '</tbody><tfoot><tr><td>Total</td>' +
        '<td class="num">' + tot.o.qty + '</td><td class="num">' + U.wt(tot.o.wt) + '</td>' +
        '<td class="num">' + tot.p.qty + '</td><td class="num">' + U.wt(tot.p.wt) + '</td>' +
        '<td class="num">' + tot.s.qty + '</td><td class="num">' + U.wt(tot.s.wt) + '</td>' +
        '<td class="num">' + U.money(tot.s.val, 0) + '</td>' +
        '<td class="num">' + tot.c.qty + '</td><td class="num">' + U.wt(tot.c.wt) + '</td></tr></tfoot>' +
      '</table></div>' +
      '<div class="card-pad hint">Closing may differ from opening + purchase − sale when a bill included a loose item that was never in stock, or when an item was edited by hand.</div>';
  }

  /* ---------------- sales register ---------------- */

  function salesPanel(d) {
    if (!d.bills.length) return '<div class="card-head"><h3>Sales register</h3></div><div class="empty">No bills in this period.</div>';
    return '<div class="card-head"><h3>Sales register</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>Bill</th><th>Date</th><th>Customer</th><th class="num">Pcs</th><th class="num">Net g</th>' +
      '<th class="num">Taxable</th><th class="num">GST</th><th class="num">Round</th><th class="num">Total</th>' +
      '<th>Mode</th></tr></thead><tbody>' +
      d.bills.slice().sort(function (a, b) { return (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')); })
        .map(function (b) {
          return '<tr style="cursor:pointer" data-bill="' + U.esc(b.id) + '">' +
            '<td><b>' + U.esc(b.no) + '</b></td><td>' + U.dmy(b.date) + '</td>' +
            '<td>' + U.esc((b.customer || {}).name || 'Cash') + '</td>' +
            '<td class="num">' + U.num(b.pieces) + '</td>' +
            '<td class="num">' + U.wt(b.netWt) + '</td>' +
            '<td class="num">' + U.money(b.taxable) + '</td>' +
            '<td class="num">' + U.money(b.gstTotal) + '</td>' +
            '<td class="num">' + U.money(b.roundOff) + '</td>' +
            '<td class="num"><b>' + U.money(b.grandTotal) + '</b></td>' +
            '<td>' + U.esc(b.payMode || '') + '</td></tr>';
        }).join('') +
      '</tbody><tfoot><tr><td colspan="4">Total</td>' +
        '<td class="num">' + U.wt(d.totals.saleWt) + '</td>' +
        '<td class="num">' + U.money(d.totals.saleTaxable) + '</td>' +
        '<td class="num">' + U.money(d.totals.saleGst) + '</td><td></td>' +
        '<td class="num">' + U.money(d.totals.saleAmt) + '</td><td></td></tr></tfoot></table></div>';
  }

  /* ---------------- purchase register ---------------- */

  function purchasePanel(d) {
    if (!d.purchases.length) return '<div class="card-head"><h3>Purchase register</h3></div><div class="empty">No purchases in this period.</div>';
    return '<div class="card-head"><h3>Purchase register</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr>' +
      '<th>No.</th><th>Date</th><th>Supplier</th><th>Bill no.</th><th class="num">Items</th>' +
      '<th class="num">Gross g</th><th class="num">Net g</th><th class="num">Amount</th></tr></thead><tbody>' +
      d.purchases.slice().sort(function (a, b) { return a.date.localeCompare(b.date); }).map(function (p) {
        return '<tr style="cursor:pointer" data-pur="' + U.esc(p.id) + '">' +
          '<td><b>' + U.esc(p.no) + '</b></td><td>' + U.dmy(p.date) + '</td>' +
          '<td>' + U.esc(p.supplier || '—') + '</td><td>' + U.esc(p.invoiceNo || '') + '</td>' +
          '<td class="num">' + (p.lines || []).length + '</td>' +
          '<td class="num">' + U.wt(p.grossWt) + '</td><td class="num">' + U.wt(p.netWt) + '</td>' +
          '<td class="num"><b>' + U.money(p.total) + '</b></td></tr>';
      }).join('') +
      '</tbody><tfoot><tr><td colspan="5">Total</td><td></td>' +
        '<td class="num">' + U.wt(d.totals.purWt) + '</td>' +
        '<td class="num">' + U.money(d.totals.purAmt) + '</td></tr></tfoot></table></div>';
  }

  /* ---------------- GST summary ---------------- */

  function gstPanel(d) {
    var map = {};
    d.bills.forEach(function (b) {
      if (!b.gstEnabled) return;
      var key = b.gstMode === 'igst' ? 'IGST ' + U.num(b.igst) + '%' : 'CGST+SGST ' + (U.num(b.cgst) + U.num(b.sgst)) + '%';
      map[key] = map[key] || { taxable: 0, cgst: 0, sgst: 0, igst: 0, count: 0 };
      map[key].taxable += U.num(b.taxable);
      map[key].cgst += U.num(b.cgstAmt);
      map[key].sgst += U.num(b.sgstAmt);
      map[key].igst += U.num(b.igstAmt);
      map[key].count++;
    });
    var keys = Object.keys(map);
    var exempt = d.bills.filter(function (b) { return !b.gstEnabled; });

    return '<div class="card-head"><h3>GST summary — ' + U.dmy(from) + ' to ' + U.dmy(to) + '</h3></div>' +
      (keys.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tax rate</th><th class="num">Bills</th>' +
        '<th class="num">Taxable</th><th class="num">CGST</th><th class="num">SGST</th><th class="num">IGST</th>' +
        '<th class="num">Total tax</th></tr></thead><tbody>' +
        keys.map(function (k) {
          var m = map[k];
          return '<tr><td><b>' + U.esc(k) + '</b></td><td class="num">' + m.count + '</td>' +
            '<td class="num">' + U.money(m.taxable) + '</td><td class="num">' + U.money(m.cgst) + '</td>' +
            '<td class="num">' + U.money(m.sgst) + '</td><td class="num">' + U.money(m.igst) + '</td>' +
            '<td class="num"><b>' + U.money(m.cgst + m.sgst + m.igst) + '</b></td></tr>';
        }).join('') + '</tbody></table></div>'
      : '<div class="empty">No GST charged in this period.</div>') +
      (exempt.length ? '<div class="card-pad hint">' + exempt.length + ' bill(s) issued without GST, total ' +
        U.rs(exempt.reduce(function (a, b) { return a + U.num(b.grandTotal); }, 0)) + '.</div>' : '');
  }

  /* ---------------- export / print ---------------- */

  function exportCsv(d) {
    var rows = [['Stock statement', U.dmy(from) + ' to ' + U.dmy(to)], [],
      ['Category', 'Metal', 'Open Pcs', 'Open g', 'Purch Pcs', 'Purch g', 'Sold Pcs', 'Sold g', 'Sale Rs', 'Close Pcs', 'Close g']];
    d.rows.forEach(function (r) {
      rows.push([r.cat.name, r.cat.metal, r.open.qty, U.r3(r.open.wt), r.pur.qty, U.r3(r.pur.wt),
        r.sold.qty, U.r3(r.sold.wt), U.r2(r.sold.val), r.close.qty, U.r3(r.close.wt)]);
    });
    rows.push([], ['Sales register'], ['Bill', 'Date', 'Customer', 'Net g', 'Taxable', 'GST', 'Round off', 'Total', 'Mode']);
    d.bills.forEach(function (b) {
      rows.push([b.no, U.dmy(b.date), (b.customer || {}).name || 'Cash', U.r3(b.netWt),
        U.r2(b.taxable), U.r2(b.gstTotal), U.r2(b.roundOff), U.r2(b.grandTotal), b.payMode || '']);
    });
    rows.push([], ['Purchase register'], ['No', 'Date', 'Supplier', 'Bill no', 'Gross g', 'Net g', 'Amount']);
    d.purchases.forEach(function (p) {
      rows.push([p.no, U.dmy(p.date), p.supplier || '', p.invoiceNo || '', U.r3(p.grossWt), U.r3(p.netWt), U.r2(p.total)]);
    });
    U.download('report_' + from + '_to_' + to + '.csv', '﻿' + U.csv(rows), 'text/csv');
    UI.toast('CSV downloaded', 'ok');
  }

  function printReport(d) {
    var s = Store.S.settings;
    var t = d.totals;
    var html = '<div class="inv">' +
      '<div class="inv-top">' + (s.logo ? '<img class="inv-logo" src="' + s.logo + '">' : '') +
        '<div class="inv-shop"><h1>' + U.esc(s.shopName) + '</h1><div>' +
        (s.address ? U.esc(s.address) + '<br>' : '') + (s.phone ? 'Ph: ' + U.esc(s.phone) : '') + '</div></div></div>' +
      '<div class="inv-title">Daily Stock &amp; Sale Report</div>' +
      '<div class="inv-meta"><div><b>Period</b>' + U.dmy(from) + ' to ' + U.dmy(to) + '</div>' +
        '<div><b>Sales</b>₹' + U.money(t.saleAmt) + ' (' + t.billCount + ' bills)</div>' +
        '<div><b>Purchases</b>₹' + U.money(t.purAmt) + ' (' + t.purCount + ' entries)</div></div>' +
      '<table class="items"><thead><tr><th rowspan="2">Category</th>' +
        '<th colspan="2">Opening</th><th colspan="2">Purchase</th><th colspan="3">Sale</th><th colspan="2">Closing</th></tr>' +
        '<tr><th>Pcs</th><th>g</th><th>Pcs</th><th>g</th><th>Pcs</th><th>g</th><th>₹</th><th>Pcs</th><th>g</th></tr></thead><tbody>' +
        d.rows.map(function (r) {
          return '<tr><td>' + U.esc(r.cat.name) + '</td>' +
            '<td class="n">' + r.open.qty + '</td><td class="n">' + U.wt3(r.open.wt) + '</td>' +
            '<td class="n">' + r.pur.qty + '</td><td class="n">' + U.wt3(r.pur.wt) + '</td>' +
            '<td class="n">' + r.sold.qty + '</td><td class="n">' + U.wt3(r.sold.wt) + '</td>' +
            '<td class="n">' + U.money(r.sold.val, 0) + '</td>' +
            '<td class="n">' + r.close.qty + '</td><td class="n">' + U.wt3(r.close.wt) + '</td></tr>';
        }).join('') + '</tbody></table>' +
      '<div class="sign"><div>Prepared by</div><div>Checked by</div></div></div>';
    Print.run(html, 'pp-a4', 'size:A4 landscape;margin:0');
  }

  return { title: 'Reports', icon: '📑', render: render };
})();
