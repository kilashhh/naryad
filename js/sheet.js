/* Shared header fields on the sheets: student details are typed once and remembered in this browser. */
(function () {
  'use strict';
  const KEY = 'naryad.sheet.fields';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
  const today = new Date();
  const defaults = {
    student: 'Seit Azhar',
    class: '11C',
    date: String(today.getDate()).padStart(2, '0') + '.' + String(today.getMonth() + 1).padStart(2, '0') + '.' + today.getFullYear(),
    project: 'Naryad — work orders and mechanic pay for small car workshops'
  };
  document.querySelectorAll('[data-field]').forEach(input => {
    const k = input.dataset.field;
    const v = saved[k] != null ? saved[k] : (defaults[k] || input.dataset.default || '');
    document.querySelectorAll('[data-field="' + k + '"]').forEach(i => { i.value = v; });
    input.addEventListener('input', () => {
      saved[k] = input.value;
      document.querySelectorAll('[data-field="' + k + '"]').forEach(i => { if (i !== input) i.value = input.value; });
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* storage blocked: fields just stay unsaved */ }
    });
  });
  const printBtn = document.getElementById('printSheet');
  if (printBtn) printBtn.addEventListener('click', () => window.print());
})();
