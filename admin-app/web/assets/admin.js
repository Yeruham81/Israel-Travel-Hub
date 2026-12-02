'use strict';
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-dismiss-notice]');
  if (!button) return;
  const notice = button.closest('.admin-notice');
  if (notice) notice.remove();
});

// Selection and confirmation are local to the private archive, never public forms.
document.addEventListener('change', (event) => {
  if (!event.target.matches('[data-select-messages]')) return;
  const form = event.target.closest('form');
  if (form) form.querySelectorAll('input[name="ids[]"][type="checkbox"]').forEach(input => { input.checked = event.target.checked; });
});
document.addEventListener('submit', (event) => {
  const form = event.target;
  if (!form.matches('[data-delete-messages]')) return;
  const count = form.querySelectorAll('input[name="ids[]"]:checked, input[name="ids[]"][type="hidden"]').length;
  if (!count || !window.confirm('Permanently delete ' + count + ' message(s)? This cannot be undone.')) { event.preventDefault(); return; }
  form.querySelector('input[name="confirmed"]').value = '1';
});

// Load only the chosen message into a native accessible dialog. Text is never interpreted as HTML.
const messageDialog = document.getElementById('inbox-message-dialog');
if (messageDialog && typeof messageDialog.showModal === 'function') {
  const title = messageDialog.querySelector('[data-message-title]');
  const body = messageDialog.querySelector('[data-message-body]');
  const status = messageDialog.querySelector('[data-message-status]');
  const content = messageDialog.querySelector('.inbox-dialog-content');
  let pending = null;
  let opener = null;
  messageDialog.querySelector('[data-message-close]').addEventListener('click', () => messageDialog.close());
  messageDialog.addEventListener('click', (event) => {
    if (event.target === messageDialog) {
      const bounds = messageDialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) messageDialog.close();
    }
  });
  messageDialog.addEventListener('close', () => {
    if (pending) pending.abort();
    pending = null;
    body.textContent = '';
    body.hidden = true;
    title.textContent = 'Original submitted message';
    status.textContent = '';
    status.hidden = true;
    content.setAttribute('aria-busy', 'false');
    if (opener) opener.focus({ preventScroll: true });
    opener = null;
  });
  document.addEventListener('click', async (event) => {
    const link = event.target.closest('[data-message-open]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const id = link.dataset.messageOpen;
    if (!/^[1-9]\d*$/.test(id)) return;
    event.preventDefault();
    if (pending) pending.abort();
    const request = new AbortController();
    pending = request;
    opener = link;
    title.textContent = link.textContent;
    body.textContent = '';
    body.hidden = true;
    status.textContent = 'Loading message…';
    status.hidden = false;
    content.setAttribute('aria-busy', 'true');
    if (!messageDialog.open) messageDialog.showModal();
    try {
      const response = await fetch('/admin/?page=inbox&message_detail=' + encodeURIComponent(id), {
        credentials: 'same-origin', cache: 'no-store', signal: request.signal,
        headers: { Accept: 'application/json' }
      });
      if (!response.ok || !(response.headers.get('content-type') || '').includes('application/json')) throw new Error('Message unavailable');
      const message = await response.json();
      if (String(message.id) !== id || typeof message.subject !== 'string' || typeof message.body !== 'string') throw new Error('Invalid message response');
      if (pending !== request || !messageDialog.open) return;
      title.textContent = message.subject;
      body.textContent = message.body;
      body.hidden = false;
      status.hidden = true;
      content.scrollTop = 0;
    } catch (error) {
      if (request.signal.aborted || pending !== request || !messageDialog.open) return;
      status.textContent = 'Unable to load this message. Close the window and try again. If your session has expired, sign in again.';
    } finally {
      if (pending === request) content.setAttribute('aria-busy', 'false');
    }
  });
}


// Explicit user-requested checks, no background schedules or stored results.
document.addEventListener('submit', async (event) => {
  const form = event.target;
  if (form.matches('[data-delete-redirect]')) {
    if (!window.confirm('Delete the redirect from ' + form.dataset.source + '?')) { event.preventDefault(); return; }
    form.querySelector('[name="confirmed"]').value = '1';
    return;
  }
  if (!form.matches('[data-check-redirects]')) return;
  event.preventDefault();
  const button = form.querySelector('button');
  if (button.disabled) return;
  const ids = JSON.parse(form.dataset.ids);
  const report = document.querySelector('[data-redirect-report]');
  const summary = report.querySelector('[data-redirect-summary]');
  const issues = report.querySelector('[data-redirect-issues]');
  const cells = new Map(Array.from(document.querySelectorAll('[data-redirect-check-id]'), cell => [cell.dataset.redirectCheckId, cell]));
  const counts = {valid: 0, chain: 0, broken: 0, unchecked: 0};
  let done = 0;
  const update = () => {
    summary.textContent = 'Checked ' + done + ' / ' + ids.length + ' · Valid ' + counts.valid + ' · Chains ' + counts.chain + ' · Broken ' + counts.broken + ' · Unchecked ' + counts.unchecked;
  };
  button.disabled = true; report.hidden = false; issues.replaceChildren();
  document.querySelectorAll('[data-redirect-check-heading]').forEach(el => { el.hidden = false; });
  for (const cell of cells.values()) { cell.hidden = false; cell.textContent = 'Pending'; delete cell.dataset.result; }
  update();
  try {
    // At most two concurrent checks; each POST is authenticated and bounded.
    let next = 0;
    const worker = async () => {
      while (next < ids.length) {
        const id = ids[next++];
        const cell = cells.get(id);
        if (cell) cell.textContent = 'Checking…';
        let result;
        try {
          const data = new URLSearchParams({action: 'check_live_redirect', rule_id: id, csrf: form.querySelector('[name="csrf"]').value});
          const response = await fetch(form.action, {method:'POST', credentials:'same-origin', cache:'no-store', body:data});
          if (!response.ok || !(response.headers.get('content-type') || '').includes('application/json')) throw new Error('Check unavailable');
          result = await response.json();
          if (!Object.prototype.hasOwnProperty.call(counts, result.status) || typeof result.detail !== 'string') throw new Error('Invalid result');
        } catch (error) { result = {status:'unchecked', detail:'Check unavailable; reload and retry.'}; }
        counts[result.status]++; done++;
        if (cell) { cell.dataset.result = result.status; cell.textContent = result.detail; }
        if (result.status !== 'valid' && !cell) {
          const item = document.createElement('li');
          item.textContent = (result.source || 'Hidden redirect') + ': ' + result.detail;
          issues.append(item);
        }
        update();
      }
    };
    await Promise.all([worker(), worker()]);
  } finally { button.disabled = false; }
});


// Phase 3: browser-only SEO editor. No save endpoint, network writes or HTML injection.
document.querySelectorAll('[data-seo-editor]').forEach(editor => {
  const fields = new Map(Array.from(editor.querySelectorAll('[data-seo-field]'), field => [field.dataset.seoField, field]));
  const initial = new Map(Array.from(fields, ([key, field]) => [key, field.value]));
  const preview = key => editor.querySelector('[data-seo-preview="' + key + '"]');
  const image = editor.querySelector('[data-seo-image]');
  const wrap = editor.querySelector('[data-seo-image-wrap]');
  const warning = editor.querySelector('[data-seo-noindex-warning]');
  const allowedImages = new Set(Array.from(fields.get('og_image').options, option => option.value));
  const empty = {title:'No title',description:'No description',og_title:'No Open Graph title',og_description:'No Open Graph description'};
  const update = () => {
    for (const [key, field] of fields) {
      const output = preview(key);
      if (output) output.textContent = field.value.trim() || empty[key];
      const counter = editor.querySelector('[data-seo-counter="' + key + '"]');
      if (!counter) continue;
      const n = Array.from(field.value).length;
      const min = Number(field.dataset.seoCountMin);
      const max = Number(field.dataset.seoCountMax);
      counter.textContent = n + ' characters · suggested ' + (min ? min + '–' + max : 'up to ' + max);
      counter.dataset.lengthState = n === 0 && min > 0 ? 'missing' : n > max ? 'long' : n < min ? 'short' : 'within';
    }
    const selected = fields.get('og_image').value;
    if (selected && allowedImages.has(selected)) {
      if (image.getAttribute('src') !== selected) image.setAttribute('src', selected);
      wrap.hidden = false;
    } else {
      image.removeAttribute('src');
      wrap.hidden = true;
    }
    warning.hidden = !fields.get('robots').value.includes('noindex');
  };
  editor.addEventListener('input', update);
  editor.addEventListener('change', update);
  editor.querySelector('[data-seo-reset]').addEventListener('click', () => {
    for (const [key, field] of fields) field.value = initial.get(key);
    update();
  });
  image.addEventListener('error', () => { wrap.hidden = true; });
  update();
});
