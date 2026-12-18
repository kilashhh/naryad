/* Test lab: runs the Stage 2 test cases against version 1.0 and version 2.0 of the logic, live in the browser. */
(function () {
  'use strict';
  const V = [{ key: 'v1', label: 'v1.0', L: window.NaryadLogicV1 }, { key: 'v2', label: 'v2.0', L: window.NaryadLogic }];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const line = (name, qty, price) => ({ name, qty, price });
  const base = () => ({
    client: 'Dana Omarova', phone: '+7 701 555 01 23', car: 'Toyota Camry 70', plate: '777ABC02', vin: '', mechanicId: 'm1',
    works: [line('Engine oil and filter change', 1, 4000), line('Brake pads replacement (axle)', 1, 8000)],
    parts: [line('Oil filter', 1, 2500), line('Engine oil 5W-30 (litre)', 4, 2800)]
  });
  const empty = () => ({ client: '', phone: '', car: '', plate: '', vin: '', mechanicId: 'm1', works: [line('', 1, '')], parts: [line('', 1, '')] });

  const tests = [
    {
      name: 'Normal use: the demo order', expect: 'Labour 12,000 ₸, parts 13,700 ₸, total 25,700 ₸, mechanic pay 4,800 ₸.',
      run(L) {
        const r = L.createOrder(base(), { no: 1 });
        if (!r.ok) return { pass: false, text: 'Rejected a valid order.' };
        const o = r.order;
        return { pass: o.labour === 12000 && o.partsTotal === 13700 && o.total === 25700 && o.pay === 4800,
          text: 'Labour ' + L.money(o.labour) + ', parts ' + L.money(o.partsTotal) + ', total ' + L.money(o.total) + ', pay ' + L.money(o.pay) + '.' };
      }
    },
    {
      name: 'Edge case: quantity −2', expect: 'The order is rejected with a clear message.',
      run(L) {
        const i = base(); i.works = [line('Engine oil and filter change', -2, 4000)]; i.parts = [line('', 1, '')];
        const r = L.createOrder(i, { no: 1 });
        return r.ok ? { pass: false, text: 'Saved with total ' + L.money(r.order.total) + ' and pay ' + L.money(r.order.pay) + '.' }
          : { pass: true, text: 'Rejected: “' + Object.values(r.errors)[0] + '”' };
      }
    },
    {
      name: 'Edge case: completely empty form', expect: 'The order is rejected: plate and at least one work are required.',
      run(L) {
        const r = L.createOrder(empty(), { no: 1 });
        return r.ok ? { pass: false, text: 'Saved an empty order: no plate, no works, total ' + L.money(r.order.total) + '.' }
          : { pass: true, text: 'Rejected with ' + Object.keys(r.errors).length + ' messages, e.g. “' + Object.values(r.errors)[0] + '”' };
      }
    },
    {
      name: 'Payroll over three orders (2 × Aidar, 1 × Marat)', expect: 'Aidar: 2 orders, pay 14,800 ₸. Marat: 1 order, pay 4,200 ₸. Yerlan: 0.',
      run(L) {
        const a = L.createOrder(base(), { no: 1 }).order;
        const b = base(); b.plate = '111AAA01'; b.works = [line('Timing belt replacement', 1, 25000)]; b.parts = [line('Timing belt kit', 1, 18000)];
        const c = base(); c.plate = '222BBB02'; c.mechanicId = 'm2'; c.works = [line('Diagnostics (computer scan)', 1, 5000), line('Wheel alignment', 1, 7000)]; c.parts = [line('', 1, '')];
        const orders = [a, L.createOrder(b, { no: 2 }).order, L.createOrder(c, { no: 3 }).order];
        const p = L.payroll(orders, 'all');
        return { pass: p[0].orders === 2 && p[0].pay === 14800 && p[1].orders === 1 && p[1].pay === 4200 && p[2].orders === 0,
          text: p.map(r => r.name.split(' ')[0] + ' ' + r.orders + ' × → ' + L.money(r.pay)).join('; ') + '.' };
      }
    },
    {
      name: 'Orders survive a page reload', expect: 'Saved orders can be read back after the page is closed and reopened.',
      run(L) {
        if (!L.store) return { pass: false, text: 'No storage code: orders exist only in memory and vanish on reload.' };
        const key = 'naryad.lab.tmp';
        const order = L.createOrder(base(), { no: 7 }).order;
        L.store.save({ orders: [order], nextNo: 8 }, key);
        const back = L.store.load(key);
        L.store.clear(key);
        const ok = back.orders.length === 1 && back.orders[0].no === 'WO-0007' && back.nextNo === 8;
        return { pass: ok, text: ok ? 'Order WO-0007 and the next number (8) were read back from localStorage.' : 'Data was not read back.' };
      }
    }
  ];

  function render(root) {
    let pass = { v1: 0, v2: 0 };
    const rows = tests.map((t, i) => {
      const cells = V.map(v => {
        let res;
        try { res = t.run(v.L); } catch (e) { res = { pass: false, text: 'Error: ' + e.message }; }
        if (res.pass) pass[v.key] += 1;
        return '<td><div class="res"><span class="badge ' + (res.pass ? 'pass' : 'fail') + '">' + (res.pass ? 'PASS' : 'FAIL') + '</span><span>' + esc(res.text) + '</span></div></td>';
      }).join('');
      return '<tr><td>' + (i + 1) + '</td><td><b>' + esc(t.name) + '</b></td><td>' + esc(t.expect) + '</td>' + cells + '</tr>';
    }).join('');
    root.innerHTML =
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>#</th><th>Test</th><th>Expected</th><th>Version 1.0</th><th>Version 2.0</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="summary-line">Result: v1.0 passes ' + pass.v1 + ' of ' + tests.length + ' · v2.0 passes ' + pass.v2 + ' of ' + tests.length + '.</p>';
  }

  const root = document.getElementById('labResults');
  render(root);
  document.getElementById('labRun').addEventListener('click', () => render(root));
})();
