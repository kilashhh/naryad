/* Naryad v2.0 — user interface for app.html */
(function () {
  'use strict';
  const L = NaryadLogic;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const form = $('#orderForm');
  const dlg = $('#viewDlg');
  const msgBox = $('#msgText');

  let data = L.store.load();
  let period = 'month';
  let openNo = null;

  /* ---------- small helpers ---------- */
  let toastTimer;
  function toast(text, kind) {
    const t = $('#toast');
    t.textContent = text;
    t.className = 'toast show' + (kind === 'bad' ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.className = 'toast'; }, 3200);
  }
  function persist() {
    if (!L.store.save(data)) toast('The browser blocked storage: orders will be lost on reload.', 'bad');
  }
  const fmtDate = iso => iso.split('-').reverse().join('.');

  /* ---------- form: setup ---------- */
  $('#mechanic').innerHTML = L.MECHANICS.map(m => '<option value="' + m.id + '">' + esc(m.name) + ' — ' + m.rate + '%</option>').join('');
  $('#chips').innerHTML = L.WORKS.map((w, i) =>
    '<button type="button" class="chip" data-i="' + i + '">' + esc(w.name) + '<b>' + L.money(w.price) + '</b></button>').join('');

  function addLine(kind, v) {
    v = v || {};
    const row = document.createElement('div');
    row.className = 'line';
    row.innerHTML =
      '<div class="combo"><input class="name" type="text" autocomplete="off" aria-label="' + (kind === 'works' ? 'Work' : 'Part') + ' name" placeholder="' +
      (kind === 'works' ? 'Choose from the list or type a work' : 'Part name') + '">' +
      (kind === 'works' ? '<ul class="menu" role="listbox" hidden></ul>' : '') + '</div>' +
      '<input class="qty" type="number" inputmode="numeric" min="1" step="1" aria-label="Quantity" placeholder="Qty">' +
      '<input class="price" type="number" inputmode="decimal" min="0" step="any" aria-label="Unit price in tenge" placeholder="Price, ₸">' +
      '<output class="lt">0 ₸</output>' +
      '<button type="button" class="icon-btn" data-remove aria-label="Remove line">✕</button>' +
      '<div class="err row-error"></div>';
    $('.name', row).value = v.name || '';
    $('.qty', row).value = v.qty == null ? 1 : v.qty;
    $('.price', row).value = v.price == null ? '' : v.price;
    $('#' + kind + 'Lines').appendChild(row);
    if (kind === 'works') setupCombo(row);
    return row;
  }

  /* Drop-down for the work name: click to see every work, type to narrow the list, or type your own text. */
  function setupCombo(row) {
    const input = $('.name', row);
    const menu = $('.menu', row);
    let active = -1;
    function render(filter) {
      const q = filter.trim().toLowerCase();
      const list = L.WORKS.map((w, i) => ({ w, i })).filter(x => !q || x.w.name.toLowerCase().includes(q));
      menu.innerHTML = list.map(x => '<li role="option" data-i="' + x.i + '"><span>' + esc(x.w.name) + '</span><b>' + L.money(x.w.price) + '</b></li>').join('');
      active = -1;
      menu.hidden = !list.length;
    }
    function pick(li) {
      const w = L.WORKS[Number(li.dataset.i)];
      input.value = w.name;
      $('.price', row).value = w.price;
      if (!$('.qty', row).value) $('.qty', row).value = 1;
      menu.hidden = true;
      input.classList.remove('invalid');
      $('.row-error', row).textContent = '';
      updateSummary();
    }
    function mark() { $$('li', menu).forEach((li, i) => li.classList.toggle('active', i === active)); }
    input.addEventListener('focus', () => render(''));
    input.addEventListener('click', () => { if (menu.hidden) render(''); });
    input.addEventListener('input', () => render(input.value));
    input.addEventListener('blur', () => { menu.hidden = true; });
    menu.addEventListener('mousedown', e => {
      const li = e.target.closest('li');
      if (li) { e.preventDefault(); pick(li); }
    });
    input.addEventListener('keydown', e => {
      const items = $$('li', menu);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (menu.hidden) render(input.value);
        const n = $$('li', menu).length;
        if (!n) return;
        active = e.key === 'ArrowDown' ? (active + 1) % n : (active - 1 + n) % n;
        mark();
        $$('li', menu)[active].scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter' && active >= 0 && !menu.hidden) {
        e.preventDefault();
        pick(items[active]);
      } else if (e.key === 'Escape') {
        menu.hidden = true;
      }
    });
  }
  const rowBlank = r => !$('.name', r).value.trim() && !$('.price', r).value.trim();

  function readLines(kind) {
    return $$('#' + kind + 'Lines .line').map(r => ({ name: $('.name', r).value, qty: $('.qty', r).value, price: $('.price', r).value }));
  }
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
    clearErrors();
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

  /* ---------- form: errors ---------- */
  function clearErrors() {
    $$('.invalid', form).forEach(el => el.classList.remove('invalid'));
    $$('.err', form).forEach(el => { el.textContent = ''; });
    $('#formMsg').textContent = '';
  }
  function showErrors(errors) {
    const simple = { plate: 'plate', phone: 'phone', mechanic: 'mechanic' };
    Object.keys(errors).forEach(key => {
      const msg = errors[key];
      if (simple[key]) {
        form.elements[key].classList.add('invalid');
        $('[data-err="' + key + '"]').textContent = msg;
      } else if (key === 'works' || key === 'parts') {
        $('[data-err="' + key + '"]').textContent = msg;
      } else {
        const m = key.match(/^(works|parts)\[(\d+)\]\.(name|qty|price)$/);
        const row = $$('#' + m[1] + 'Lines .line')[Number(m[2])];
        $('.' + m[3], row).classList.add('invalid');
        const box = $('.row-error', row);
        box.textContent = (box.textContent ? box.textContent + ' ' : '') + msg;
      }
    });
    $('#formMsg').textContent = 'The order was not saved. Please fix the highlighted fields.';
    const first = $('.invalid', form);
    if (first) first.focus();
    else $('#formMsg').scrollIntoView({ block: 'center' });
  }

  /* ---------- form: events ---------- */
  form.addEventListener('input', e => {
    if (e.target.classList.contains('invalid')) {
      e.target.classList.remove('invalid');
      const row = e.target.closest('.line');
      if (row) $('.row-error', row).textContent = '';
      else { const box = $('[data-err="' + e.target.name + '"]'); if (box) box.textContent = ''; }
    }
    updateSummary();
  });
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
      const free = $$('#worksLines .line').find(rowBlank);
      const row = free || addLine('works');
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
    clearErrors();
    const res = L.createOrder(readForm(), { no: data.nextNo });
    if (!res.ok) { showErrors(res.errors); return; }
    data.orders.unshift(res.order);
    data.nextNo += 1;
    persist();
    renderAll();
    resetForm();
    toast('Saved ' + res.order.no + ' — total ' + L.money(res.order.total));
  });

  /* ---------- orders + payroll ---------- */
  function renderOrders() {
    $('#cntOrders').textContent = data.orders.length;
    $('#ordersBody').innerHTML = data.orders.length ? data.orders.map(o =>
      '<tr><td><b>' + o.no + '</b></td><td>' + fmtDate(o.date) + '</td>' +
      '<td>' + esc(o.client || '—') + '<br><span class="opt">' + esc(o.car || '') + '</span></td>' +
      '<td>' + esc(o.plate) + '</td><td>' + esc(o.mechanicName) + '</td>' +
      '<td class="num">' + L.money(o.total) + '</td>' +
      '<td>' + (o.ready ? '<span class="badge ready">Ready</span>' : '<span class="badge">Open</span>') + '</td>' +
      '<td><div class="row-actions"><button class="btn small secondary" data-act="view" data-no="' + o.no + '">Open</button>' +
      '<button class="btn small danger" data-act="del" data-no="' + o.no + '">Delete</button></div></td></tr>'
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
    if (!b) return;
    if (b.dataset.act === 'view') return openOrder(b.dataset.no);
    if (window.confirm('Delete ' + b.dataset.no + '? This cannot be undone.')) {
      data.orders = data.orders.filter(o => o.no !== b.dataset.no);
      persist();
      renderAll();
      toast(b.dataset.no + ' deleted.');
    }
  });

  /* ---------- order dialog ---------- */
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
      '<div><span>Plate: </span><b>' + esc(o.plate) + '</b></div>' +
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
    if (url) { a.href = url; a.removeAttribute('aria-disabled'); a.title = ''; }
    else { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); a.title = 'This order has no valid phone number'; }
  }
  msgBox.addEventListener('input', syncWhatsapp);
  $('#dlgClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  $('#printBtn').addEventListener('click', () => window.print());
  $('#copyBtn').addEventListener('click', () => {
    const done = () => toast('Message copied.');
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(msgBox.value).then(done, () => { msgBox.select(); document.execCommand('copy'); done(); });
    else { msgBox.select(); document.execCommand('copy'); done(); }
  });
  $('#readyBtn').addEventListener('click', () => {
    const o = data.orders.find(x => x.no === openNo);
    if (!o) return;
    o.ready = !o.ready;
    persist();
    renderOrders();
    $('#readyBtn').textContent = o.ready ? 'Mark as open' : 'Mark as ready';
    toast(o.no + (o.ready ? ' marked as ready.' : ' marked as open.'));
  });

  /* ---------- start ---------- */
  addLine('works');
  addLine('parts');
  updateSummary();
  renderAll();
})();
