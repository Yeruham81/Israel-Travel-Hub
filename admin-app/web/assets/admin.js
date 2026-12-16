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


// SEO preview uses textContent; authenticated publication stays on the existing POST endpoint.
function initSeoEditor(editor) {
  const fields = new Map(Array.from(editor.querySelectorAll('[data-seo-field]'), field => [field.dataset.seoField, field]));
  const initial = new Map(Array.from(fields, ([key, field]) => [key, field.value]));
  const preview = key => editor.querySelector('[data-seo-preview="' + key + '"]');
  const image = editor.querySelector('[data-seo-image]');
  const wrap = editor.querySelector('[data-seo-image-wrap]');
  const form = editor.querySelector('[data-seo-publish]');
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
    // Robots directives are protected and never submitted.
  };
  editor.addEventListener('input', update);
  editor.addEventListener('change', update);
  editor.querySelector('[data-seo-reset]').addEventListener('click', () => {
    for (const [key, field] of fields) field.value = initial.get(key);
    update();
  });
  form.addEventListener('submit', event => {
    if (!Array.from(fields).some(([key, field]) => field.value !== initial.get(key))) {
      event.preventDefault();
      return;
    }
    if (!window.confirm('Commit these SEO changes to MAIN and start validation and deployment?')) event.preventDefault();
  });
  image.addEventListener('error', () => { wrap.hidden = true; });
  update();
}

// Delegated handler also covers editors loaded into the dialog after initial page load.
document.addEventListener('submit', async event => {
  const form = event.target;
  if (!form.matches('[data-seo-query-refresh]')) return;
  event.preventDefault();
  const panel = form.closest('[data-seo-query-panel]');
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled) return;
  const status = panel.querySelector('[data-seo-query-status]');
  const tbody = panel.querySelector('[data-seo-query-rows]');
  const results = panel.querySelector('[data-seo-query-results]');
  const empty = panel.querySelector('[data-seo-query-empty]');
  const metrics = ['query','clicks','impressions','ctr','position'];
  button.disabled = true;
  status.textContent = 'Loading search queries…';
  panel.setAttribute('aria-busy','true');
  try {
    const response = await fetch('/admin/?page=seo', {method:'POST',body:new FormData(form),credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}});
    if (!response.ok || !(response.headers.get('content-type') || '').includes('application/json')) throw new Error('Report unavailable');
    const report = await response.json();
    if (report.path !== panel.dataset.path || String(report.days) !== panel.dataset.days ||
      typeof report.from !== 'string' || typeof report.to !== 'string' || typeof report.updated !== 'string' ||
      typeof report.limited !== 'boolean' || !Array.isArray(report.rows) || report.rows.length > 50 ||
      !report.rows.every(row => row && metrics.every(key => typeof row[key] === 'string'))) throw new Error('Invalid report');
    const fragment = document.createDocumentFragment();
    for (const row of report.rows) {
      const tr = document.createElement('tr');
      for (const key of metrics) {
        const td = document.createElement('td');
        td.textContent = row[key];
        tr.append(td);
      }
      fragment.append(tr);
    }
    tbody.replaceChildren(fragment);
    results.hidden = report.rows.length === 0;
    empty.hidden = report.rows.length !== 0;
    panel.querySelector('summary').textContent = 'Search queries (' + report.rows.length + ')';
    panel.querySelector('[data-seo-query-period]').textContent = 'Reporting period: ' + adminDateDisplay(report.from) + ' – ' + adminDateDisplay(report.to);
    status.textContent = 'Updated ' + adminDateDisplay(report.updated) + (report.limited ? ' · Top 50 returned' : '');
    button.textContent = 'Refresh queries';
  } catch (error) {
    status.textContent = 'Search queries unavailable. Existing displayed results retained. Retry shortly.';
  } finally {
    button.disabled = false;
    panel.setAttribute('aria-busy','false');
  }
});

let activeSeoDialog = null;
let seoDialogRequest = null;
function showSeoDialog(dialog, opener = null, direct = false) {
  if (typeof dialog.showModal !== 'function') return false;
  dialog.removeAttribute('open');
  activeSeoDialog = dialog;
  dialog.querySelectorAll('[data-seo-editor]').forEach(initSeoEditor);
  const closeUrl = dialog.querySelector('.seo-dialog-close').href;
  dialog.querySelectorAll('[data-seo-dialog-close]').forEach(control => {
    control.addEventListener('click', event => {
      event.preventDefault();
      dialog.close();
    });
  });
  dialog.addEventListener('close', () => {
    if (activeSeoDialog === dialog) activeSeoDialog = null;
    dialog.remove();
    if (direct) history.replaceState(null, '', closeUrl);
    if (opener) opener.focus({preventScroll:true});
  }, {once:true});
  dialog.showModal();
  return true;
}
const initialSeoDialog = document.getElementById('seo-details');
if (initialSeoDialog) {
  if (!showSeoDialog(initialSeoDialog, null, true)) initialSeoDialog.querySelectorAll('[data-seo-editor]').forEach(initSeoEditor);
}
document.addEventListener('click', async event => {
  const link = event.target.closest('[data-seo-dialog-open]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      typeof HTMLDialogElement === 'undefined' || typeof HTMLDialogElement.prototype.showModal !== 'function') return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.pathname !== '/admin/' || url.searchParams.get('page') !== 'seo' || !url.searchParams.has('inspect')) return;
  event.preventDefault();
  if (activeSeoDialog) return;
  if (seoDialogRequest) seoDialogRequest.abort();
  const request = new AbortController();
  seoDialogRequest = request;
  link.setAttribute('aria-busy','true');
  try {
    const response = await fetch(url.href, {credentials:'same-origin',cache:'no-store',signal:request.signal});
    if (!response.ok || new URL(response.url).origin !== location.origin) throw new Error('Editor unavailable');
    const parsed = new DOMParser().parseFromString(await response.text(),'text/html');
    const fragment = parsed.querySelector('dialog#seo-details');
    if (!fragment || fragment.querySelector('script,iframe,object,embed')) throw new Error('Editor unavailable');
    if (seoDialogRequest !== request || request.signal.aborted) return;
    const dialog = document.importNode(fragment,true);
    document.body.append(dialog);
    if (!showSeoDialog(dialog,link)) throw new Error('Editor unavailable');
  } catch (error) {
    if (seoDialogRequest === request && !request.signal.aborted) location.assign(url.href);
  } finally {
    link.removeAttribute('aria-busy');
    if (seoDialogRequest === request) seoDialogRequest = null;
  }
});

// Phase 4: an on-demand audit of the full sitemap, independent of table filtering.
document.querySelectorAll('[data-seo-audit]').forEach(form => {
  const panel = form.closest('.seo-audit-panel');
  const report = panel.querySelector('[data-seo-audit-report]');
  const progress = panel.querySelector('[data-seo-audit-progress]');
  const meter = panel.querySelector('[data-seo-audit-meter]');
  const summary = panel.querySelector('[data-seo-audit-summary]');
  const scope = panel.querySelector('[data-seo-audit-scope]');
  const filter = panel.querySelector('[data-seo-audit-filter]');
  const tbody = panel.querySelector('[data-seo-audit-results]');
  const empty = panel.querySelector('[data-seo-audit-empty]');
  const start = form.querySelector('button[type="submit"]');
  const stop = form.querySelector('[data-seo-stop]');
  const paths = JSON.parse(form.dataset.paths);
  const csrf = form.querySelector('[name="csrf"]').value;
  let results = [], stopped = false, running = false;
  const incomplete = path => ({path, metadata_read:false, http_code:0, title_key:null, description_key:null, issues:[{code:'request_unchecked',severity:'unchecked',message:'Check unavailable. Reload the page and retry.'}]});
  const validResult = (value, path) => value && value.path === path &&
    typeof value.metadata_read === 'boolean' && Number.isInteger(value.http_code) &&
    Array.isArray(value.issues) && value.issues.every(issue => issue && ['error','warning','unchecked'].includes(issue.severity) && typeof issue.message === 'string') &&
    ['title_key','description_key'].every(key => value[key] === null || (typeof value[key] === 'string' && /^[a-f0-9]{64}$/.test(value[key])));
  const duplicateGroups = key => {
    const groups = new Map();
    for (const result of results) {
      if (!result[key]) continue;
      if (!groups.has(result[key])) groups.set(result[key], []);
      groups.get(result[key]).push(result);
    }
    return Array.from(groups.values()).filter(group => group.length > 1);
  };
  const finishDuplicates = () => {
    for (const [key,label] of [['title_key','Meta title'],['description_key','Meta description']]) {
      for (const group of duplicateGroups(key)) {
        for (const result of group) result.issues.push({code:key+'_duplicate', severity:'error', message:label+' duplicated across '+group.length+' checked pages. Also: '+group.filter(item => item.path !== result.path).slice(0,4).map(item => item.path).join(', ')+(group.length>5?' …':'')});
      }
    }
  };
  const stats = () => {
    const counts = {error:0,warning:0,unchecked:0,clear:0};
    for (const result of results) {
      const severities = new Set(result.issues.map(issue => issue.severity));
      for (const severity of severities) counts[severity]++;
      if (!severities.size) counts.clear++;
    }
    return counts;
  };
  const update = () => {
    const c = stats();
    meter.value = results.length;
    progress.textContent = (running ? 'Checking ' : stopped ? 'Stopped: ' : 'Completed: ') + results.length+' / '+paths.length+' pages';
    summary.textContent = 'Errors '+c.error+' · Recommendations '+c.warning+' · Incomplete '+c.unchecked+' · No findings '+c.clear;
    scope.textContent = running ? 'Duplicate metadata is evaluated when the scan finishes.' :
      'Counts are pages, and categories can overlap. Duplicate detection covers successfully read metadata only. '+(results.length<paths.length ? (paths.length-results.length)+' pages were not checked.' : '');
  };
  const render = () => {
    tbody.replaceChildren();
    const mode = filter.value;
    const sorted = results.slice().sort((a,b) => a.path.localeCompare(b.path));
    for (const result of sorted) {
      const issues = result.issues.filter(issue => ['all','issues'].includes(mode) || issue.severity === mode);
      if (mode !== 'all' && issues.length === 0) continue;
      const row = document.createElement('tr');
      const path = document.createElement('td');
      const link = document.createElement('a');
      link.href = '/admin/?page=seo&inspect='+encodeURIComponent(result.path);link.setAttribute('data-seo-dialog-open','');
      link.textContent = result.path;path.append(link);
      const status = document.createElement('td');status.textContent = result.http_code ? String(result.http_code) : 'Not checked';
      const findings = document.createElement('td');
      if (!issues.length) findings.textContent = 'No findings from these checks';
      else {
        const ul = document.createElement('ul');ul.className = 'seo-audit-findings';
        for (const issue of issues) {
          const item = document.createElement('li');
          item.dataset.severity = issue.severity;
          item.textContent = issue.message;ul.append(item);
        }
        findings.append(ul);
      }
      row.append(path,status,findings);tbody.append(row);
    }
    empty.hidden = tbody.children.length > 0;
  };
  filter.addEventListener('change', render);
  stop.addEventListener('click', () => { stopped = true;stop.disabled = true; });
  form.addEventListener('submit', async event => {
    event.preventDefault();if (running) return;
    results=[];stopped=false;running=true;start.disabled=true;stop.hidden=false;stop.disabled=false;
    report.hidden=false;filter.value='issues';tbody.replaceChildren();empty.hidden=true;update();
    let next = 0;
    const worker = async () => {
      while (!stopped && next < paths.length) {
        const path = paths[next++];
        let result;
        try {
          const body = new URLSearchParams({action:'check_seo_page',page_path:path,csrf});
          const response = await fetch(form.action,{method:'POST',credentials:'same-origin',cache:'no-store',body});
          if (!response.ok || !(response.headers.get('content-type') || '').includes('application/json')) throw new Error('Check unavailable');
          result=await response.json();if (!validResult(result,path)) throw new Error('Invalid audit result');
        } catch (error) { result=incomplete(path); }
        results.push(result);update();
        if (results.length % 8 === 0) render();
      }
    };
    try { await Promise.all([worker(),worker()]); }
    finally { finishDuplicates();running=false;start.disabled=false;stop.hidden=true;update();render(); }
  });
});

const accountDialog = document.querySelector('[data-account-dialog]');
if (accountDialog && typeof accountDialog.showModal === 'function') {
  const close = accountDialog.querySelector('.seo-dialog-close');
  accountDialog.removeAttribute('open');
  accountDialog.addEventListener('cancel', event => { event.preventDefault(); location.assign(close.href); });
  accountDialog.showModal();
}
document.addEventListener('click', event => {
  const button = event.target.closest('[data-generate-account-password]');
  if (!button) return;
  const form = button.closest('form');
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const password = Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('');
  form.elements.password.value = password;
  form.elements.password_confirm.value = password;
  const output = form.querySelector('[data-generated-account-password]');
  output.textContent = password;
  output.hidden = false;
});
document.addEventListener('input', event => {
  if (!event.target.matches('[name="password"],[name="password_confirm"]')) return;
  const output = event.target.closest('form')?.querySelector('[data-generated-account-password]');
  if (output) { output.textContent = ''; output.hidden = true; }
});
document.addEventListener('submit', event => {
  const message = event.target.dataset.accountConfirm;
  if (message && !window.confirm(message)) event.preventDefault();
});

const auditDialog = document.querySelector('[data-audit-dialog]');
if (auditDialog && typeof auditDialog.showModal === 'function') {
  const close = auditDialog.querySelector('.seo-dialog-close');
  auditDialog.removeAttribute('open');
  auditDialog.addEventListener('cancel', event => { event.preventDefault(); location.assign(close.href); });
  auditDialog.showModal();
}


// Fare changes are a single direct save. Never discard other dirty rows silently.
function initFareForm(form) {
  if (!form || form.dataset.fareInitialized) return;
  form.dataset.fareInitialized = 'true';
  const inputs = [...form.querySelectorAll('[data-fare-input]')];
  const rows = [...form.querySelectorAll('[data-fare-row-save]')];
  const all = form.querySelector('[data-fare-save-all]');
  const status = form.querySelector('[data-fare-form-status]');
  let submitting = false;
  const dirty = () => inputs.filter(input => input.value !== input.dataset.original);
  const valid = () => inputs.every(input => input.validity.valid && /^\d+$/.test(input.value));
  const update = () => {
    const changes = dirty();
    const okay = valid() && !submitting;
    rows.forEach((button, index) => {
      button.disabled = !okay || changes.length !== 1 || changes[0] !== inputs[index];
    });
    all.disabled = !okay || changes.length === 0;
    status.textContent = submitting ? 'Saving fares…' :
      changes.length ? (valid() ? changes.length + ' unsaved change(s).' : 'Enter whole prices between ₪100 and ₪15,000.') :
      'Changes are published automatically after validation.';
  };
  form.addEventListener('input', update);
  form.addEventListener('submit', event => {
    const changes = dirty();
    if (submitting || !valid() || !changes.length ||
        (changes.length > 1 && event.submitter !== all)) {
      event.preventDefault();
      return;
    }
    submitting = true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = 'Saving fares…';
    // Do not disable the clicked submit button before the browser serializes its value.
  });
  window.addEventListener('pageshow', () => {
    submitting = false;
    form.removeAttribute('aria-busy');
    update();
  });
  update();
}

for (const form of document.querySelectorAll('[data-fares-form]')) initFareForm(form);

// Only the authenticated Fares panel is refreshed, never the entire page.
// Stop on terminal status; preserve any unsaved edits and avoid concurrent requests.
let farePanel = document.querySelector('[data-fare-panel]');
function scheduleFareRefresh() {
  if (!farePanel) return;
  const seconds = Number(farePanel.dataset.farePoll);
  if (![15, 60].includes(seconds)) return;
  window.setTimeout(refreshFarePanel, seconds * 1000);
}
async function refreshFarePanel() {
  if (!farePanel || !farePanel.isConnected) return;
  if (document.hidden) { scheduleFareRefresh(); return; }
  const dirty = () => [...farePanel.querySelectorAll('[data-fare-input]')]
    .some(input => input.value !== input.dataset.original);
  if (dirty() || farePanel.querySelector('form[aria-busy="true"]')) {
    scheduleFareRefresh(); return;
  }
  try {
    const response = await fetch('/admin/?page=pricing', {
      credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 401 || response.status === 403) {
      farePanel.dataset.farePoll = '0';
      farePanel.querySelector('[data-fare-refresh-note]').textContent = 'Session or access expired. Reload to continue.';
      return;
    }
    if (!response.ok) throw new Error('Status unavailable');
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const next = doc.querySelector('[data-fare-panel]');
    if (!next) {
      farePanel.dataset.farePoll = '0';
      farePanel.querySelector('[data-fare-refresh-note]').textContent = 'Session or access expired. Reload to continue.';
      return;
    }
    if (!dirty() && !farePanel.querySelector('form[aria-busy="true"]')) {
      const imported = document.importNode(next, true);
      farePanel.replaceWith(imported);
      farePanel = imported;
      initFareForm(farePanel.querySelector('[data-fares-form]'));
    }
  } catch {
    const note = farePanel.querySelector('[data-fare-refresh-note]');
    if (note && !note.querySelector('[data-fare-retry-note]')) {
      const warning = document.createElement('span');
      warning.dataset.fareRetryNote = 'true';
      warning.textContent = ' · Status temporarily unavailable; retrying automatically.';
      note.append(warning);
    }
  } finally {
    scheduleFareRefresh();
  }
}
scheduleFareRefresh();


// Keep direct links to automation sections usable while tables are collapsed.
function openLinkedJobSection() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target) return;
  let section = target.closest('details.job-fold');
  if (!section) return;
  while (section) {
    section.open = true;
    section = section.parentElement?.closest('details.job-fold');
  }
  target.scrollIntoView({block: 'start'});
}
openLinkedJobSection();
window.addEventListener('hashchange', openLinkedJobSection);

/* Open an existing content group before navigating to its anchor. */
(function () {
    function openGroup(hash) {
        if (!/^#content-group-[a-z0-9-]+$/.test(hash)) return;
        var target = document.getElementById(hash.slice(1));
        if (target && target.tagName === 'DETAILS') target.open = true;
    }
    document.addEventListener('click', function (event) {
        var link = event.target.closest('a[data-open-content-group]');
        if (link) openGroup(link.hash);
    });
    window.addEventListener('hashchange', function () { openGroup(location.hash); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { openGroup(location.hash); });
    else openGroup(location.hash);
}());
