/* Naryad v2.0 — business logic (no DOM). Used by app.html and the test lab on sa2.html. */
(function (g) {
  'use strict';

  const WORKSHOP = 'AutoPro Service';
  const MECHANICS = [
    { id: 'm1', name: 'Aidar Kenzhebayev', rate: 40 },
    { id: 'm2', name: 'Marat Sadykov', rate: 35 },
    { id: 'm3', name: 'Yerlan Tulegenov', rate: 45 }
  ];
  const WORKS = [
    { name: 'Diagnostics (computer scan)', price: 5000 },
    { name: 'Engine oil and filter change', price: 4000 },
    { name: 'Brake pads replacement (axle)', price: 8000 },
    { name: 'Tyre fitting (set of 4)', price: 6000 },
    { name: 'Wheel alignment', price: 7000 },
    { name: 'Front suspension arm replacement', price: 12000 },
    { name: 'Timing belt replacement', price: 25000 },
    { name: 'A/C refill and check', price: 9000 }
  ];

  const nf = new Intl.NumberFormat('en-US');
  const money = n => nf.format(Math.round(n)) + ' ₸';
  const str = v => String(v == null ? '' : v).trim();
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const pad = (n, w) => String(n).padStart(w, '0');
  const isoDate = d => d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2);
  const orderNo = n => 'WO-' + pad(n, 4);
  const findMech = id => MECHANICS.find(m => m.id === id) || null;
  const normalizePlate = s => str(s).toUpperCase().replace(/[\s-]/g, '');
  // a row the user never touched: no name and no price
  const isBlank = l => !str(l.name) && !str(l.price);
  const lineTotal = l => num(l.qty) * num(l.price);
  const sum = ls => ls.filter(l => !isBlank(l)).reduce((s, l) => s + lineTotal(l), 0);

  /** Live totals. Mechanic pay = labour x rate; parts never count towards pay. */
  function calcTotals(input) {
    const mech = findMech(input.mechanicId);
    const rate = mech ? mech.rate : 0;
    const labour = sum(input.works || []);
    const parts = sum(input.parts || []);
    return { labour, parts, total: labour + parts, rate, pay: Math.round(labour * rate / 100) };
  }

  /** v2.0: returns an object of error messages keyed by field ({} = valid). */
  function validate(input) {
    const e = {};
    const plate = normalizePlate(input.plate);
    if (!plate) e.plate = "Enter the car's licence plate.";
    else if (!/^[A-Z0-9]{5,10}$/.test(plate)) e.plate = 'Use 5–10 letters or digits, for example 777ABC02.';

    const digits = str(input.phone).replace(/\D/g, '');
    if (digits && (digits.length < 10 || digits.length > 12)) e.phone = 'Enter 10–12 digits, for example +7 701 555 01 23.';

    if (!findMech(input.mechanicId)) e.mechanic = 'Choose the mechanic who did the work.';

    ['works', 'parts'].forEach(kind => {
      (input[kind] || []).forEach((l, i) => {
        if (isBlank(l)) return;
        const key = kind + '[' + i + '].';
        if (!str(l.name)) e[key + 'name'] = 'Type or choose a name.';
        const q = Number(l.qty);
        if (!str(l.qty) || !Number.isInteger(q) || q < 1 || q > 99) e[key + 'qty'] = 'Quantity must be a whole number from 1 to 99.';
        const p = Number(l.price);
        if (!str(l.price) || !Number.isFinite(p) || p < 0) e[key + 'price'] = 'Enter a price of 0 or more.';
      });
    });
    if (!(input.works || []).some(l => !isBlank(l))) e.works = 'Add at least one work.';
    return e;
  }

  /** Validates, then builds the order record. ctx = { no: <number>, now?: Date } */
  function createOrder(input, ctx) {
    const errors = validate(input);
    if (Object.keys(errors).length) return { ok: false, errors };
    const mech = findMech(input.mechanicId);
    const clean = ls => ls.filter(l => !isBlank(l)).map(l => ({ name: str(l.name), qty: Number(l.qty), price: Number(l.price) }));
    const works = clean(input.works);
    const parts = clean(input.parts);
    const t = calcTotals({ mechanicId: mech.id, works, parts });
    return {
      ok: true, errors: {},
      order: {
        no: orderNo(ctx.no), date: isoDate((ctx && ctx.now) || new Date()),
        client: str(input.client), phone: str(input.phone), car: str(input.car),
        plate: normalizePlate(input.plate), vin: str(input.vin).toUpperCase(),
        mechanicId: mech.id, mechanicName: mech.name, rate: mech.rate,
        works, parts, labour: t.labour, partsTotal: t.parts, total: t.total, pay: t.pay, ready: false
      }
    };
  }

  /** Pay per mechanic. period: 'today' | 'month' | 'all'. */
  function payroll(orders, period, now) {
    const d = isoDate(now || new Date());
    const inPeriod = o => period === 'all' || (period === 'today' ? o.date === d : o.date.slice(0, 7) === d.slice(0, 7));
    const list = orders.filter(inPeriod);
    return MECHANICS.map(m => {
      const mine = list.filter(o => o.mechanicId === m.id);
      return {
        id: m.id, name: m.name, rate: m.rate, orders: mine.length,
        labour: mine.reduce((s, o) => s + o.labour, 0), pay: mine.reduce((s, o) => s + o.pay, 0)
      };
    });
  }

  function buildMessage(o) {
    const who = o.client ? 'Hello, ' + o.client.split(' ')[0] + '!' : 'Hello!';
    const car = o.car ? 'Your ' + o.car + ' (' + o.plate + ')' : 'Your car (' + o.plate + ')';
    return who + ' ' + car + ' is ready for pickup. Total to pay: ' + money(o.total) + '. Order ' + o.no + '. — ' + WORKSHOP;
  }

  /** WhatsApp click-to-chat link, or '' if the phone number is not usable. */
  function whatsappUrl(o, text) {
    let d = str(o.phone).replace(/\D/g, '');
    if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1);
    else if (d.length === 10) d = '7' + d;
    if (d.length < 11) return '';
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text == null ? buildMessage(o) : text);
  }

  /** v2.0: orders and the next order number survive a page reload (localStorage). */
  const KEY = 'naryad.v2.data';
  const store = {
    load(key) {
      try {
        const d = JSON.parse(g.localStorage.getItem(key || KEY));
        if (d && Array.isArray(d.orders) && Number.isInteger(d.nextNo)) return d;
      } catch (e) { /* fall through to empty data */ }
      return { orders: [], nextNo: 1 };
    },
    save(data, key) {
      try { g.localStorage.setItem(key || KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
    },
    clear(key) { try { g.localStorage.removeItem(key || KEY); } catch (e) { /* ignore */ } }
  };

  g.NaryadLogic = {
    version: '2.0', WORKSHOP, MECHANICS, WORKS, money, isoDate, orderNo,
    calcTotals, lineTotal, validate, createOrder, payroll, buildMessage, whatsappUrl, store
  };
})(window);
