'use strict';

// No source-code editing, persistent storage or writes. Proposals remain local.
function contentScope(matches, current, scope, selected) {
  const pages = [...new Set(matches.map(match => match.page))];
  return pages.filter(page => page === current || scope === 'all' || (scope === 'selected' && selected.includes(page)));
}

function initContentEditor(root) {
  const get = name => root.querySelector('[data-text-' + name + ']');
  const edit = get('edit'), fragment = get('fragment'), replacement = get('replacement');
  const status = get('status'), scope = get('scope'), results = get('results');
  const current = root.dataset.page, commit = root.dataset.commit;
  let selected = null, found = null, generation = 0;
  const pending = [];
  const leave = event => { event.preventDefault(); event.returnValue = ''; };
  const radios = [...root.querySelectorAll('input[name="content-text-scope"]')];
  function invalidate() { generation++; found = null; scope.hidden = true; }
  function scopeValue() { return radios.find(radio => radio.checked)?.value || 'current'; }
  function updateChecks() {
    const mode = scopeValue();
    for (const input of results.querySelectorAll('input[type=checkbox]')) {
      input.disabled = input.value === current || mode !== 'selected';
      if (mode !== 'selected') input.checked = input.value === current || mode === 'all';
    }
  }
  function updatePending() {
    const list = get('proposals'); list.replaceChildren();
    pending.forEach((change,index) => {
      const row = document.createElement('div');
      const text = document.createElement('p');
      text.textContent = change.original + ' → ' + change.replacement + ' · ' + change.pages.join(', ');
      const remove = document.createElement('button');
      remove.type = 'button'; remove.textContent = 'Remove';
      remove.addEventListener('click', () => { pending.splice(index,1); updatePending(); });
      row.append(text,remove); list.append(row);
    });
    get('pending').hidden = pending.length === 0;
    if (pending.length) window.addEventListener('beforeunload',leave);
    else window.removeEventListener('beforeunload',leave);
  }
  for (const button of root.querySelectorAll('[data-text-id]')) {
    button.addEventListener('click', () => {
      selected = button; invalidate();
      fragment.value = button.querySelector('[data-text-original]').textContent;
      replacement.value = fragment.value; edit.hidden = false;
      status.textContent = 'Select the exact original fragment to change.';
      fragment.focus();
    });
  }
  fragment.addEventListener('input', invalidate);
  replacement.addEventListener('input', invalidate);
  radios.forEach(radio => radio.addEventListener('change', updateChecks));
  get('search').addEventListener('click', async () => {
    invalidate();
    const original = fragment.value, next = replacement.value;
    if (!selected || !original.trim() || original === next ||
      !selected.querySelector('[data-text-original]').textContent.includes(original)) {
      status.textContent = 'Enter an exact original fragment and a different replacement.'; return;
    }
    const attempt = generation;
    status.textContent = 'Finding matching pages…';
    try {
      const query = new URLSearchParams({page:'content',edit:current,commit,text_matches:selected.dataset.textId,fragment:original});
      const response = await fetch('/admin/?' + query,{credentials:'same-origin',cache:'no-store',redirect:'error'});
      if (!response.ok) throw new Error('Unavailable');
      const data = await response.json();
      if (attempt !== generation) return;
      if (data.commit !== commit || !Array.isArray(data.matches) || !data.matches.some(m => m.page === current)) throw new Error('Invalid matches');
      found = {original,replacement:next,matches:data.matches,id:Number(selected.dataset.textId)};
      const grouped = new Map();
      data.matches.forEach(match => {
        if (!grouped.has(match.page)) grouped.set(match.page,[]);
        grouped.get(match.page).push(match);
      });
      results.replaceChildren();
      for (const [page,matches] of grouped) {
        const box = document.createElement('div');
        const label = document.createElement('label');
        const input = document.createElement('input'); input.type='checkbox'; input.value=page;
        label.append(input,document.createTextNode(' ' + page + ' (' + matches.reduce((n,m)=>n+m.count,0) + ' matches)'));
        box.append(label);
        for (const match of matches) {
          const context = document.createElement('p');
          context.textContent = [match.before, '[' + match.text + ']', match.after].filter(Boolean).join(' · ');
          box.append(context);
        }
        results.append(box);
      }
      radios.forEach(radio => { radio.checked = radio.value === 'current'; });
      get('summary').textContent = grouped.size + ' matching page(s). Review context before selecting a scope.';
      scope.hidden = false; updateChecks();
      status.textContent = grouped.size > 1 ? 'The original text appears on additional pages.' : 'The original text appears on this page only.';
    } catch {
      if (attempt === generation) status.textContent = 'Unable to find matches. Reload or select a longer fragment.';
    }
  });
  get('stage').addEventListener('click', () => {
    if (!found) return;
    const pages = contentScope(found.matches,current,scopeValue(),
      [...results.querySelectorAll('input:checked')].map(input=>input.value));
    // Stage exact occurrence references; publication and overlap checks are not enabled yet.
    pending.push({original:found.original,replacement:found.replacement,pages,
      occurrences:found.matches.filter(match=>pages.includes(match.page) && (match.page !== current || match.id === found.id))});
    updatePending(); invalidate(); edit.hidden = true;
  });
  get('clear').addEventListener('click', () => {
    if (!window.confirm('Discard all local content changes?')) return;
    pending.length=0; updatePending();
  });
}
for (const editor of document.querySelectorAll('[data-content-editor]')) initContentEditor(editor);
