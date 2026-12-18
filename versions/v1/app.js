/* Naryad v1.0 — ORIGINAL MVP interface, saved unchanged for Stage 2 testing. Do not edit. */
(function () {
  'use strict';
  const L = NaryadLogicV1;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const form = $('#orderForm');
  const dlg = $('#viewDlg');
  const msgBox = $('#msgText');

  const data = { orders: [], nextNo: 1 };   // v1.0: kept in memory only
  let period = 'month';
  let openNo = null;

  let toastTimer;
  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.className = 'toast show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast'; }, 3200);
  }
  const fmtDate = iso => iso.split('-').reverse().join('.');

  $('#mechanic').innerHTML = L.MECHANICS.map(m => '<option value="' + m.id + '">' + esc(m.name) + ' — ' + m.rate + '%</option>').join('');
  $('#worksList').innerHTML = L.WORKS.map(w => '<option value="' + esc(w.name) + '"></option>').join('');
  $('#chips').innerHTML = L.WORKS.map((w, i) =>
    '<button type="button" class="chip" data-i="' + i + '">' + esc(w.name) + '<b>' + L.money(w.price) + '</b></button>').join('');

  function addLine(kind, v) {
    v = v || {};
    const row = document.createElement('div');
    row.className = 'line';
    row.innerHTML =
      '<input class="name" type="text" autocomplete="off" aria-label="' + (kind === 'works' ? 'Work' : 'Part') + ' name" placeholder="' +
      (kind === 'works' ? 'Choose or type a work' : 'Part name') + '"' + (kind === 'works' ? ' list="worksList"' : '') + '>' +
      '<input class="qty" type="number" inputmode="numeric" aria-label="Quantity" placeholder="Qty">' +
      '<input class="price" type="number" inputmode="decimal" aria-label="Unit price in tenge" placeholder="Price, ₸">' +
      '<output class="lt">0 ₸</output>' +
      '<button type="button" class="icon-btn" data-remove aria-label="Remove line">✕</button>' +
      '<div class="err row-error"></div>';
    $('.name', row).value = v.name || '';
    $('.qty', row).value = v.qty == null ? 1 : v.qty;
    $('.price', row).value = v.price == null ? '' : v.price;
    $('#' + kind + 'Lines').appendChild(row);
    return row;
  }
  const rowBlank = r => !$('.name', r).value.trim() && !$('.price', r).value.trim();
  const readLines = kind => $$('#' + kind + 'Lines .line').map(r => ({ name: $('.name', r).value, qty: $('.qty', r).value, price: $('.price', r).value }));
  function readForm() {
    const f = form.elements;
    return {
      client: f.client.value, phone: f.phone.value, car: f.car.value, plate: f.plate.value, vin: f.vin.value,
      mechanicId: f.mechanic.value, works: readLines('works'), parts: readLines('parts')
    };
  }
  function resetForm() {
    const mech = form.elements.mechanic.value;
    form.reset();
    form.elements.mechanic.value = mech;
    $('#worksLines').innerHTML = '';
    $('#partsLines').innerHTML = '';
    addLine('works');
    addLine('parts');
    updateSummary();
  }
  function fillDemo() {
    resetForm();
    const f = form.elements;
    f.client.value = 'Dana Omarova';
    f.phone.value = '+7 701 555 01 23';
    f.car.value = 'Toyota Camry 70';
    f.plate.value = '777ABC02';
    f.mechanic.value = 'm1';
    $('#worksLines').innerHTML = '';
    $('#partsLines').innerHTML = '';
    addLine('works', { name: 'Engine oil and filter change', qty: 1, price: 4000 });
    addLine('works', { name: 'Brake pads replacement (axle)', qty: 1, price: 8000 });
    addLine('parts', { name: 'Oil filter', qty: 1, price: 2500 });
    addLine('parts', { name: 'Engine oil 5W-30 (litre)', qty: 4, price: 2800 });
    updateSummary();
    toast('Demo order loaded. Press “Save work order”.');
  }
  function updateSummary() {
    const input = readForm();
    const t = L.calcTotals(input);
    $('#sLabour').textContent = L.money(t.labour);
    $('#sParts').textContent = L.money(t.parts);
    $('#sTotal').textContent = L.money(t.total);
    $('#sRate').textContent = t.rate + '% of labour';
    $('#sPay').textContent = L.money(t.pay);
    ['works', 'parts'].forEach(kind => $$('#' + kind + 'Lines .line').forEach((r, i) => {
      $('.lt', r).textContent = L.money(L.lineTotal(input[kind][i]));
    }));
  }

  form.addEventListener('input', updateSummary);
  form.addEventListener('change', e => {
    const row = e.target.closest('.line');
    if (row && e.target.classList.contains('name') && row.parentElement.id === 'worksLines') {
      const hit = L.WORKS.find(w => w.name === e.target.value);
      if (hit && !$('.price', row).value) { $('.price', row).value = hit.price; updateSummary(); }
    }
  });
  form.addEventListener('click', e => {
    const rm = e.target.closest('[data-remove]');
    if (rm) {
      const row = rm.closest('.line');
      const wrap = row.parentElement;
      row.remove();
      if (!wrap.children.length) addLine(wrap.id === 'worksLines' ? 'works' : 'parts');
      updateSummary();
    }
    const chip = e.target.closest('.chip');
    if (chip) {
      const w = L.WORKS[Number(chip.dataset.i)];
      const row = $$('#worksLines .line').find(rowBlank) || addLine('works');
      $('.name', row).value = w.name;
      $('.qty', row).value = 1;
      $('.price', row).value = w.price;
      updateSummary();
    }
  });
  $('#addWork').addEventListener('click', () => addLine('works'));
  $('#addPart').addEventListener('click', () => addLine('parts'));
  $('#demoBtn').addEventListener('click', fillDemo);
  $('#resetBtn').addEventListener('click', resetForm);

  form.addEventListener('submit', e => {
    e.preventDefault();
    const res = L.createOrder(readForm(), { no: data.nextNo });
    data.orders.unshift(res.order);
    data.nextNo += 1;
    renderAll();
    resetForm();
    toast('Saved ' + res.order.no + ' — total ' + L.money(res.order.total));
  });

  function renderOrders() {
    $('#cntOrders').textContent = data.orders.length;
    $('#ordersBody').innerHTML = data.orders.length ? data.orders.map(o =>
      '<tr><td><b>' + o.no + '</b></td><td>' + fmtDate(o.date) + '</td>' +
      '<td>' + esc(o.client || '—') + '<br><span class="opt">' + esc(o.car || '') + '</span></td>' +
      '<td>' + esc(o.plate) + '</td><td>' + esc(o.mechanicName) + '</td>' +
      '<td class="num">' + L.money(o.total) + '</td>' +
      '<td>' + (o.ready ? '<span class="badge ready">Ready</span>' : '<span class="badge">Open</span>') + '</td>' +
      '<td><div class="row-actions"><button class="btn small secondary" data-act="view" data-no="' + o.no + '">Open</button></div></td></tr>'
    ).join('') : '<tr><td colspan="8" class="empty">No work orders yet. Fill in the form above, or press “Load demo order”.</td></tr>';
  }
  function renderPayroll() {
    const rows = L.payroll(data.orders, period);
    $('#payBody').innerHTML = rows.map(r =>
      '<tr><td>' + esc(r.name) + '</td><td class="num">' + r.rate + '%</td><td class="num">' + r.orders +
      '</td><td class="num">' + L.money(r.labour) + '</td><td class="num"><b>' + L.money(r.pay) + '</b></td></tr>').join('');
    $('#payOrders').textContent = rows.reduce((s, r) => s + r.orders, 0);
    $('#payLabour').textContent = L.money(rows.reduce((s, r) => s + r.labour, 0));
    $('#payTotal').textContent = L.money(rows.reduce((s, r) => s + r.pay, 0));
  }
  function renderAll() { renderOrders(); renderPayroll(); }

  $('#period').addEventListener('change', e => { period = e.target.value; renderPayroll(); });
  $$('.tab').forEach(tab => tab.addEventListener('click', () => {
    $$('.tab').forEach(t => t.setAttribute('aria-selected', String(t === tab)));
    $('#panelOrders').hidden = tab.dataset.panel !== 'orders';
    $('#panelPayroll').hidden = tab.dataset.panel !== 'payroll';
  }));
  $('#ordersBody').addEventListener('click', e => {
    const b = e.target.closest('button[data-act]');
    if (b) openOrder(b.dataset.no);
  });

  const rowsHtml = ls => ls.map(l =>
    '<tr><td>' + esc(l.name) + '</td><td class="num">' + l.qty + '</td><td class="num">' + L.money(l.price) +
    '</td><td class="num">' + L.money(l.qty * l.price) + '</td></tr>').join('');
  const tableHtml = (title, ls) => !ls.length ? '' :
    '<h4>' + title + '</h4><table class="tbl"><thead><tr><th>Description</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr></thead><tbody>' +
    rowsHtml(ls) + '</tbody></table>';

  function openOrder(no) {
    const o = data.orders.find(x => x.no === no);
    if (!o) return;
    openNo = no;
    $('#dlgTitle').textContent = 'Work order ' + o.no;
    $('#dlgBody').innerHTML =
      '<h3>' + esc(L.WORKSHOP) + ' — work order ' + o.no + '</h3>' +
      '<div class="dlg-meta">' +
      '<div><span>Date: </span>' + fmtDate(o.date) + '</div>' +
      '<div><span>Client: </span>' + esc(o.client || '—') + '</div>' +
      '<div><span>Car: </span>' + esc(o.car || '—') + '</div>' +
      '<div><span>Phone: </span>' + esc(o.phone || '—') + '</div>' +
      '<div><span>Plate: </span><b>' + esc(o.plate || '—') + '</b></div>' +
      '<div><span>VIN: </span>' + esc(o.vin || '—') + '</div>' +
      '<div><span>Mechanic: </span>' + esc(o.mechanicName) + '</div></div>' +
      tableHtml('Works', o.works) + tableHtml('Parts', o.parts) +
      '<div class="dlg-totals"><div class="sum-row"><span>Labour</span><span>' + L.money(o.labour) + '</span></div>' +
      '<div class="sum-row"><span>Parts</span><span>' + L.money(o.partsTotal) + '</span></div>' +
      '<div class="sum-row total"><span>Total</span><span>' + L.money(o.total) + '</span></div></div>' +
      '<div class="dlg-internal no-print">Mechanic pay (internal, not printed): <b>' + L.money(o.pay) + '</b> = ' + o.rate + '% of labour</div>';
    msgBox.value = L.buildMessage(o);
    syncWhatsapp();
    $('#readyBtn').textContent = o.ready ? 'Mark as open' : 'Mark as ready';
    dlg.showModal();
  }
  function syncWhatsapp() {
    const o = data.orders.find(x => x.no === openNo);
    const a = $('#waLink');
    const url = o ? L.whatsappUrl(o, msgBox.value) : '';
    if (url) { a.href = url; a.removeAttribute('aria-disabled'); }
    else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
  }
  msgBox.addEventListener('input', syncWhatsapp);
  $('#dlgClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  $('#printBtn').addEventListener('click', () => window.print());
  $('#copyBtn').addEventListener('click', () => {
    msgBox.select();
    document.execCommand('copy');
    toast('Message copied.');
  });
  $('#readyBtn').addEventListener('click', () => {
    const o = data.orders.find(x => x.no === openNo);
    if (!o) return;
    o.ready = !o.ready;
    renderOrders();
    $('#readyBtn').textContent = o.ready ? 'Mark as open' : 'Mark as ready';
    toast(o.no + (o.ready ? ' marked as ready.' : ' marked as open.'));
  });

  addLine('works');
  addLine('parts');
  updateSummary();
  renderAll();
})();
