/* ============================================================
   Dashboard — today's rates, today's numbers, quick actions.
   ============================================================ */
var Dashboard = (function () {
  'use strict';

  function metalSummary(list, metal) {
    var f = list.filter(function (it) {
      var c = Store.catById(it.categoryId);
      return c && c.metal === metal;
    });
    return Store.sumWt(f);
  }

  function rateCard(r) {
    if (!r) return '';
    var arrow = r.diff == null || r.diff === 0
      ? '<span class="flat">—</span>'
      : (r.diff > 0 ? '<span class="up">▲ ' + U.money(Math.abs(r.diff), 0) + '</span>'
                    : '<span class="down">▼ ' + U.money(Math.abs(r.diff), 0) + '</span>');
    return '<div class="stat ' + r.cat.metal + '">' +
      '<div class="lbl">' + U.esc(r.cat.name) + '</div>' +
      '<div class="val">' + (r.rate ? U.rs(r.rate, 0) : '—') + '</div>' +
      '<div class="sub">per gram &nbsp; ' + arrow + '</div></div>';
  }

  function render(root) {
    var today = U.today();
    var bills = Store.billsOn(today);
    var purch = Store.purchasesOn(today);
    var stock = Store.inStock();

    var saleAmt = bills.reduce(function (a, b) { return a + U.num(b.grandTotal); }, 0);
    var saleWt  = bills.reduce(function (a, b) { return a + U.num(b.netWt); }, 0);
    var purAmt  = purch.reduce(function (a, p) { return a + U.num(p.total); }, 0);
    var purWt   = purch.reduce(function (a, p) { return a + U.num(p.netWt); }, 0);

    var g = metalSummary(stock, 'gold'), s = metalSummary(stock, 'silver');

    // rate cards: 22K gold, fine silver, khamgaon silver
    var all = Store.ratesForDate(today);
    var pick = [];
    var g22 = all.filter(function (r) { return r.cat.metal === 'gold' && r.cat.purity === '916'; })[0];
    var g24 = all.filter(function (r) { return r.cat.metal === 'gold' && r.cat.purity === '999'; })[0];
    var sf  = all.filter(function (r) { return r.cat.metal === 'silver' && !r.cat.khamgaon && r.cat.purity === '999'; })[0];
    var sk  = all.filter(function (r) { return r.cat.khamgaon; })[0];
    [g22, g24, sf, sk].forEach(function (r) { if (r) pick.push(r); });
    if (!pick.length) pick = all.slice(0, 4);

    var missing = all.filter(function (r) { return !r.rate || (Store.rateRecordOn(r.cat.id, today) || {}).date !== today; });

    root.innerHTML =
      (missing.length
        ? '<div class="card card-pad" style="border-color:var(--warn);background:var(--warn-soft);margin-bottom:12px">' +
          '<div class="row"><b>⚠️ ' + missing.length + ' categor' + (missing.length === 1 ? 'y has' : 'ies have') +
          ' no rate set for today.</b><span class="spacer"></span>' +
          '<button class="btn sm" id="goRates">Update rates</button></div>' +
          '<div class="hint" style="margin-top:4px">Bills use the last rate entered until you update it.</div></div>'
        : '') +

      '<div class="grid g4" style="margin-bottom:12px">' + pick.map(rateCard).join('') + '</div>' +

      '<div class="grid g4" style="margin-bottom:12px">' +
        '<div class="stat"><div class="lbl">Today\'s Sale</div><div class="val">' + U.rs(saleAmt, 0) + '</div>' +
          '<div class="sub">' + bills.length + ' bill' + (bills.length === 1 ? '' : 's') + ' • ' + U.wt(saleWt) + ' g</div></div>' +
        '<div class="stat"><div class="lbl">Today\'s Purchase</div><div class="val">' + U.rs(purAmt, 0) + '</div>' +
          '<div class="sub">' + purch.length + ' entr' + (purch.length === 1 ? 'y' : 'ies') + ' • ' + U.wt(purWt) + ' g</div></div>' +
        '<div class="stat gold"><div class="lbl">Gold in Stock</div><div class="val">' + U.wt(g.net) + ' g</div>' +
          '<div class="sub">' + g.qty + ' pieces</div></div>' +
        '<div class="stat silver"><div class="lbl">Silver in Stock</div><div class="val">' + U.wt(s.net) + ' g</div>' +
          '<div class="sub">' + s.qty + ' pieces</div></div>' +
      '</div>' +

      '<div class="grid g4" style="margin-bottom:12px">' +
        '<button class="btn primary lg block" id="qBill">🧾 New Bill</button>' +
        '<button class="btn gold lg block" id="qRate">📈 Update Rates</button>' +
        '<button class="btn lg block" id="qStock">📦 Add Stock</button>' +
        '<button class="btn lg block" id="qOrder">📝 New Order</button>' +
      '</div>' +

      '<div class="grid g2">' +
        '<div class="card"><div class="card-head"><h3>Recent Bills</h3>' +
          '<button class="btn sm ghost" id="allBills">View all</button></div>' + recentBills() + '</div>' +
        '<div class="card"><div class="card-head"><h3>Pending Orders</h3>' +
          '<button class="btn sm ghost" id="allOrders">View all</button></div>' + pendingOrders() + '</div>' +
      '</div>';

    var go = function (id, route) {
      var el = U.$('#' + id, root);
      if (el) el.onclick = function () { App.go(route); };
    };
    go('goRates', 'rates'); go('qRate', 'rates');
    go('qStock', 'purchase'); go('allBills', 'billing'); go('allOrders', 'orders');
    U.$('#qBill', root).onclick = function () { App.go('billing'); setTimeout(function () { Billing.newBill(); }, 30); };
    U.$('#qOrder', root).onclick = function () { App.go('orders'); setTimeout(function () { Orders.edit(null); }, 30); };

    U.on(root, 'click', '[data-bill]', function (e, t) { Billing.view(t.dataset.bill); });
    U.on(root, 'click', '[data-order]', function (e, t) { Orders.edit(t.dataset.order); });
  }

  function recentBills() {
    var list = Store.S.bills.slice().sort(function (a, b) {
      return (b.date + (b.time || '')).localeCompare(a.date + (a.time || ''));
    }).slice(0, 7);
    if (!list.length) return '<div class="empty">No bills yet. Press <b>New Bill</b> to make your first one.</div>';
    return '<div class="tbl-wrap"><table class="tbl" style="min-width:0"><tbody>' +
      list.map(function (b) {
        return '<tr style="cursor:pointer" data-bill="' + U.esc(b.id) + '">' +
          '<td><b>' + U.esc(b.no) + '</b><div class="hint">' + U.dmy(b.date) + '</div></td>' +
          '<td>' + U.esc((b.customer || {}).name || 'Cash') + '</td>' +
          '<td class="num">' + U.wt(b.netWt) + ' g</td>' +
          '<td class="num"><b>' + U.rs(b.grandTotal, 0) + '</b></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function pendingOrders() {
    var list = Store.S.orders.filter(function (o) {
      return o.status !== 'delivered' && o.status !== 'cancelled';
    }).sort(function (a, b) { return (a.dueDate || '9999').localeCompare(b.dueDate || '9999'); }).slice(0, 7);
    if (!list.length) return '<div class="empty">No pending orders.</div>';
    var today = U.today();
    return '<div class="tbl-wrap"><table class="tbl" style="min-width:0"><tbody>' +
      list.map(function (o) {
        var late = o.dueDate && o.dueDate < today;
        return '<tr style="cursor:pointer" data-order="' + U.esc(o.id) + '">' +
          '<td><b>' + U.esc(o.no) + '</b><div class="hint">' + U.esc((o.customer || {}).name || '') + '</div></td>' +
          '<td><span class="tag ' + (late ? 'bad' : '') + '">' + (o.dueDate ? U.dmy(o.dueDate) : 'no date') + '</span></td>' +
          '<td><span class="tag">' + U.esc((o.status || 'pending').replace(/_/g, ' ')) + '</span></td>' +
          '<td class="num">' + U.rs(o.grandTotal, 0) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  return { title: 'Dashboard', icon: '📊', render: render };
})();
