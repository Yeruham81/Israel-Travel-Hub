'use strict';

// The browser may choose MM/DD/YYYY for a native date input. Keep its ISO
// value and native calendar, but use a locale-independent visible field.
function adminDateDisplay(value) {
  return typeof value === 'string' ? value.replace(/^(\d{4})-(\d{2})-(\d{2})(?=$|[T ])/, '$3/$2/$1') : '';
}
function adminDateIso(value) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!m) return null;
  const day = Number(m[1]), month = Number(m[2]), year = Number(m[3]);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1]) return null;
  return m[3] + '-' + m[2] + '-' + m[1];
}
function adminDateValidation(value, min = '', max = '', required = false) {
  const text = value.trim(), iso = adminDateIso(text);
  if (!text) return {iso: '', error: required ? 'Enter a date as DD/MM/YYYY.' : ''};
  if (!iso) return {iso: '', error: 'Enter a valid date as DD/MM/YYYY.'};
  if (min && iso < min) return {iso: '', error: 'Date must be on or after ' + adminDateDisplay(min) + '.'};
  if (max && iso > max) return {iso: '', error: 'Date must be on or before ' + adminDateDisplay(max) + '.'};
  return {iso, error: ''};
}
function initAdminDates(root = document) {
  root.querySelectorAll('input[type="date"]:not([data-admin-date-native])').forEach(native => {
    const wrap = document.createElement('span');
    wrap.className = 'admin-date-control';
    const field = document.createElement('input');
    field.type = 'text';
    field.className = native.className + ' admin-date-display';
    field.placeholder = 'DD/MM/YYYY';
    field.title = 'Day/month/year (DD/MM/YYYY)';
    field.autocomplete = 'off';
    field.maxLength = 10;
    field.required = native.required;
    field.disabled = native.disabled;
    field.readOnly = native.readOnly;
    field.value = adminDateDisplay(native.value);
    const label = native.labels && native.labels[0];
    field.setAttribute('aria-label', (label ? label.textContent.trim() + ' — ' : '') + 'DD/MM/YYYY');
    if (native.id) { field.id = native.id; native.removeAttribute('id'); }
    const sync = () => {
      const result = adminDateValidation(field.value, native.min, native.max, field.required);
      field.setCustomValidity(result.error);
      native.value = result.iso;
    };
    native.before(wrap);
    wrap.append(field, native);
    native.dataset.adminDateNative = '1';
    native.required = false;
    native.tabIndex = -1;
    native.setAttribute('aria-hidden', 'true');
    field.addEventListener('input', sync);
    field.addEventListener('change', sync);
    const fromCalendar = () => { field.value = adminDateDisplay(native.value); sync(); };
    native.addEventListener('change', fromCalendar);
    native.addEventListener('input', fromCalendar);
    if (typeof native.showPicker === 'function' && !native.disabled && !native.readOnly) {
      const picker = document.createElement('button');
      picker.type = 'button';
      picker.className = 'admin-date-picker';
      picker.setAttribute('aria-label', 'Open calendar');
      picker.title = 'Open calendar';
      picker.textContent = '▦';
      picker.addEventListener('click', event => {
        event.preventDefault();
        try { native.showPicker(); } catch (_) { field.focus(); }
      });
      wrap.append(picker);
    }
    if (native.form) {
      native.form.addEventListener('reset', () => {
        window.setTimeout(fromCalendar, 0);
      });
      native.form.addEventListener('submit', event => {
        sync();
        if (!field.checkValidity()) { event.preventDefault(); field.reportValidity(); }
      });
    }
    sync();
  });
}
initAdminDates();
