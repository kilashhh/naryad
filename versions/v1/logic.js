/* Naryad v1.0 — ORIGINAL MVP, saved unchanged for Stage 2 testing. Do not edit. */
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
  const num = v => Number(v) || 0;
  const pad = (n, w) => String(n).padStart(w, '0');
  const isoDate = d => d.getFullYear() + '-' + pad(d.getMonth() + 1, 2) + '-' + pad(d.getDate(), 2);
  const orderNo = n => 'WO-' + pad(n, 4);
  const findMech = id => MECHANICS.find(m => m.id === id) || MECHANICS[0];
  const isBlank = l => !String(l.name).trim() && !String(l.price).trim();
  const lineTotal = l => num(l.qty) * num(l.price);
  const sum = ls => ls.filter(l => !isBlank(l)).reduce((s, l) => s + lineTotal(l), 0);

  function calcTotals(input) {
    const rate = findMech(input.mechanicId).rate;
    const labour = sum(input.works || []);
    const parts = sum(input.parts || []);
    return { labour, parts, total: labour + parts, rate, pay: Math.round(labour * rate / 100) };
  }

  // v1.0: every submitted form becomes an order.
  function createOrder(input, ctx) {
    const mech = findMech(input.mechanicId);
    const clean = ls => ls.filter(l => !isBlank(l)).map(l => ({ name: l.name, qty: num(l.qty), price: num(l.price) }));
    const works = clean(input.works);
    const parts = clean(input.parts);
    const t = calcTotals({ mechanicId: mech.id, works, parts });
    return {
      ok: true, errors: {},
      order: {
        no: orderNo(ctx.no), date: isoDate((ctx && ctx.now) || new Date()),
        client: input.client, phone: input.phone, car: input.car, plate: input.plate, vin: input.vin,
        mechanicId: mech.id, mechanicName: mech.name, rate: mech.rate,
        works, parts, labour: t.labour, partsTotal: t.parts, total: t.total, pay: t.pay, ready: false
      }
    };
  }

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

  function whatsappUrl(o, text) {
    let d = String(o.phone || '').replace(/\D/g, '');
    if (d.length === 11 && d[0] === '8') d = '7' + d.slice(1);
    else if (d.length === 10) d = '7' + d;
    if (d.length < 11) return '';
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(text == null ? buildMessage(o) : text);
  }

  g.NaryadLogicV1 = {
    version: '1.0', WORKSHOP, MECHANICS, WORKS, money, isoDate, orderNo,
    calcTotals, lineTotal, createOrder, payroll, buildMessage, whatsappUrl
  };
})(window);
