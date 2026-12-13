'use strict';

// Text-only proposals. GitHub draft saving is separate from publication.
function contentScope(matches, current, scope, selected) {
  const pages = [...new Set(matches.map(match => match.page))];
  return pages.filter(page => page === current || scope === 'all' || (scope === 'selected' && selected.includes(page)));
}

function contentRetryable(result) {
  return result?.status === 'not_found' || (result?.status === 'completed' &&
    ['failure','cancelled','timed_out','startup_failure'].includes(result.conclusion));
}

function initContentEditor(root) {
  const get = name => root.querySelector('[data-text-' + name + ']');
  const edit = get('edit'), fragment = get('fragment'), replacement = get('replacement');
  const status = get('status'), scope = get('scope'), results = get('results');
  const current = root.dataset.page, commit = root.dataset.commit;
  let selected = null, found = null, generation = 0, saving = false;
  const pending = [];
  let draft = null, checking = false, approving = false, approvedRun = null;
  function showReview(review, fresh) {
    const button = get('approve'), output = get('review-status'), run = get('review-link'), pr = get('pr-link');
    if (!button) return;
    button.hidden = !fresh || !approvedRun || (review && !contentRetryable(review));
    run.hidden = !Number.isSafeInteger(review?.run_id) || review.run_id < 1;
    if (!run.hidden) run.href = 'https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/'+review.run_id;
    pr.hidden = !(review?.status === 'completed' && review.conclusion === 'success');
    if (!pr.hidden) pr.href = 'https://github.com/Yeruham81/Israel-Travel-Hub/pulls?q='+encodeURIComponent('is:pr head:content-review/'+draft.branch.split('/')[1]);
    output.textContent = !review || review.status === 'not_found' ? '' : 'Review preparation: '+(review.status === 'completed' ? review.conclusion : review.status)+'. No automatic merge.';
  }
  get('approve')?.addEventListener('click',async()=>{
    if (!draft || !approvedRun || checking || approving) return;
    if (!window.confirm('Prepare a pull request from the verified draft? This does not merge or publish.')) return;
    approving = true; get('approve').disabled = true;
    try {
      const body = new URLSearchParams({...draft,action:'approve_content_review',csrf:root.dataset.csrf,validation_run_id:String(approvedRun)});
      const response = await fetch('/admin/?page=content',{method:'POST',body,credentials:'same-origin',cache:'no-store',redirect:'error'});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Review request not confirmed.');
      showReview(data,true);
    } catch (error) { get('review-status').textContent = error.message; }
    finally { approving = false; get('approve').disabled = false; }
  });
  function setDraft(branch, draftCommit) {
    if (!/^content-draft\/[a-f0-9]{32}$/.test(branch) || !/^[a-f0-9]{40}$/.test(draftCommit)) return;
    draft = {branch,draft_commit:draftCommit};
    approvedRun = null;
    showReview(null,false);
    const link = get('draft-link');
    link.href = 'https://github.com/Yeruham81/Israel-Travel-Hub/tree/' + branch;
    link.hidden = false;
    if (get('validation')) get('validation').hidden = false;
    const url = new URL(window.location.href);
    url.searchParams.set('draft_branch',branch);
    url.searchParams.set('draft_commit',draftCommit);
    window.history.replaceState(null,'',url);
  }
  async function checkValidation(dispatch) {
    if (!draft || checking || approving || saving) return;
    checking = true;
    approvedRun = null;
    showReview(null,false);
    const output = get('validation-status'), runLink = get('run-link');
    const start = get('validate'), refresh = get('refresh');
    start.disabled = true; refresh.disabled = true;
    output.textContent = dispatch ? 'Requesting validation…' : 'Checking validation…';
    try {
      const params = new URLSearchParams(draft);
      let response;
      if (dispatch) {
        params.set('action','validate_content_draft');
        params.set('csrf',root.dataset.csrf);
        response = await fetch('/admin/?page=content',{method:'POST',body:params,credentials:'same-origin',cache:'no-store',redirect:'error'});
      } else {
        params.set('page','content'); params.set('draft_status','1');
        response = await fetch('/admin/?'+params,{credentials:'same-origin',cache:'no-store',redirect:'error'});
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Validation status unavailable.');
      const messages = {not_found:'No validation run found yet.',requested:'Validation requested. Refresh status to check progress.',queued:'Validation queued.',in_progress:'Validation running.',waiting:'Validation waiting.',pending:'Validation pending.',completed:'Validation result: '+data.conclusion};
      output.textContent = (messages[data.status] || 'Validation status: '+data.status) + (data.fresh ? '' : ' Draft is stale; create a new draft.');
      runLink.hidden = !Number.isSafeInteger(data.run_id) || data.run_id < 1;
      if (!runLink.hidden) runLink.href = 'https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/'+data.run_id;
      start.disabled = !data.fresh || !contentRetryable(data);
      start.textContent = data.status === 'completed' && contentRetryable(data) ? 'Retry validation' : 'Validate draft';
      approvedRun = data.status === 'completed' && data.conclusion === 'success' && data.fresh && Number.isSafeInteger(data.run_id) ? data.run_id : null;
      showReview(data.review || null,data.fresh);
    } catch (error) {
      output.textContent = error.message;
      start.disabled = false;
    } finally {
      checking = false; refresh.disabled = false;
    }
  }
  get('validate')?.addEventListener('click',()=>checkValidation(true));
  get('refresh')?.addEventListener('click',()=>checkValidation(false));
  if (get('validation')) {
    const query = new URLSearchParams(window.location.search);
    const branch = query.get('draft_branch'), draftCommit = query.get('draft_commit');
    if (branch && draftCommit) { setDraft(branch,draftCommit); checkValidation(false); }
  }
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
      remove.type = 'button'; remove.textContent = 'Remove'; remove.disabled = saving;
      remove.addEventListener('click', () => { pending.splice(index,1); updatePending(); });
      row.append(text,remove); list.append(row);
    });
    get('pending').hidden = pending.length === 0;
    get('clear').disabled = saving;
    if (get('save')) get('save').disabled = saving;
    if (pending.length) window.addEventListener('beforeunload',leave);
    else window.removeEventListener('beforeunload',leave);
  }
  for (const button of root.querySelectorAll('[data-text-id]')) {
    button.addEventListener('click', () => {
      if (saving) return;
      selected = button; invalidate();
      fragment.value = button.querySelector('[data-text-original]').textContent;
      replacement.value = fragment.value; edit.hidden = false;
      status.textContent = 'Select the exact original fragment to change.';
      fragment.focus();
    });
  }
  for (const button of root.querySelectorAll('[data-text-restore-id]')) {
    button.addEventListener('click', () => {
      if (saving || checking || approving) return;
      const node = [...root.querySelectorAll('[data-text-id]')].find(item => item.dataset.textId === button.dataset.textRestoreId);
      if (!node || node.querySelector('[data-text-original]').textContent !== button.dataset.textRestoreAfter) {
        status.textContent = 'Current text changed. Reload before restoring.'; return;
      }
      node.click();
      fragment.value = button.dataset.textRestoreAfter;
      replacement.value = button.dataset.textRestoreBefore;
      invalidate();
      status.textContent = 'Previous text loaded. Find matching pages and confirm to create a new draft.';
      edit.scrollIntoView({block:'nearest'});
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
    if (!found || saving) return;
    const pages = contentScope(found.matches,current,scopeValue(),
      [...results.querySelectorAll('input:checked')].map(input=>input.value));
    pending.push({id:found.id,original:found.original,replacement:found.replacement,pages,scope:scopeValue()});
    updatePending(); invalidate(); edit.hidden = true;
  });
  get('save')?.addEventListener('click', async () => {
    if (saving || checking || approving || !pending.length) return;
    if (!window.confirm('Save these text changes as a GitHub draft? This will not publish the website.')) return;
    saving = true; updatePending();
    const output = get('save-status'), link = get('draft-link');
    link.hidden = true;
    output.textContent = 'Saving GitHub draft…';
    try {
      const body = new URLSearchParams({action:'save_content_draft',csrf:root.dataset.csrf,
        current,commit,changes:JSON.stringify(pending)});
      const response = await fetch('/admin/?page=content',{method:'POST',body,credentials:'same-origin',cache:'no-store',redirect:'error'});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Draft not confirmed.');
      if (!/^content-draft\/[a-f0-9]{32}$/.test(data.branch) || !/^[a-f0-9]{40}$/.test(data.commit)) throw new Error('Draft not confirmed.');
      pending.length = 0;
      setDraft(data.branch,data.commit);
      if (get('validate')) get('validate').disabled = false;
      output.textContent = 'Draft saved. No content published.' + (data.audited ? '' : ' Audit record unavailable.');
    } catch (error) {
      output.textContent = 'Save not confirmed: ' + error.message + ' Check GitHub before retrying.';
    } finally {
      saving = false; updatePending();
    }
  });
  get('clear').addEventListener('click', () => {
    if (saving || !window.confirm('Discard all local content changes?')) return;
    pending.length=0; updatePending();
  });
}
for (const editor of document.querySelectorAll('[data-content-editor]')) initContentEditor(editor);
