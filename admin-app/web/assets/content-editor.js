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

function contentSaveBlocked({saving,busy,draft,pending,reloadRequired}) {
  if (reloadRequired) return 'The website has been updated. Reload updated content before saving another change.';
  if (saving || busy) return 'Another content operation is running. Try again after it finishes.';
  if (draft) return 'A saved draft is still open. Finish publishing it or close the draft before saving new changes.';
  if (!pending) return 'Confirm a local change before saving.';
  return '';
}

function initContentEditor(root) {
  const get = name => root.querySelector('[data-text-' + name + ']');
  const edit = get('edit'), fragment = get('fragment'), replacement = get('replacement');
  const status = get('status'), scope = get('scope'), results = get('results');
  const current = root.dataset.page, commit = root.dataset.commit;
  let selected = null, found = null, generation = 0, saving = false;
  const pending = [];
  let draft = null, checking = false, approving = false, approvedRun = null;
  let publishing = false, publication = null, poll = null, prepareRequested = 0, validateRequested = 0, publishRequested = 0;
  let reloadRequired = false;
  const flashKey = 'ith-content-published:'+current;
  const busy = () => checking || approving || saving || publishing;
  function closeDraft(message) {
    clearTimeout(poll); draft = null; approvedRun = null; publication = null;
    prepareRequested = 0; validateRequested = 0; publishRequested = 0;
    get('validation').hidden = true; get('draft-link').hidden = true;
    get('save-status').textContent = message; updatePending();
    const url = new URL(window.location.href);
    url.searchParams.delete('draft_branch'); url.searchParams.delete('draft_commit');
    window.history.replaceState(null,'',url);
  }
  function finishPublication(deployedCommit) {
    reloadRequired = deployedCommit !== commit;
    closeDraft('Changes published successfully. Draft closed.' +
      (reloadRequired ? ' Reload updated content before editing again.' : ''));
    get('reload').hidden = !reloadRequired;
    if (reloadRequired && !pending.length && edit.hidden && /^[a-f0-9]{40}$/.test(deployedCommit || '')) {
      try {
        window.sessionStorage.setItem(flashKey,deployedCommit);
        window.location.reload();
      } catch { /* The visible reload action remains available. */ }
    }
  }
  get('reload')?.addEventListener('click',()=>{
    if ((pending.length || !edit.hidden) && !window.confirm('Reload the updated page and discard unsaved local changes?')) return;
    window.removeEventListener('beforeunload',leave);
    window.location.reload();
  });
  try {
    const flashed = window.sessionStorage.getItem(flashKey);
    if (flashed === commit) get('save-status').textContent = 'Changes published successfully. Draft closed.';
    if (flashed) window.sessionStorage.removeItem(flashKey);
  } catch { /* Session storage is optional. */ }
  const passed = run => run?.status === 'completed' && run.conclusion === 'success';
  const active = run => run && ['requested','queued','in_progress','waiting','pending'].includes(run.status);
  const recent = at => Date.now() - at < 120000;
  function schedule() {
    clearTimeout(poll);
    if (draft && !publication?.published) poll = setTimeout(()=>checkValidation(false),25000);
  }
  function showReview(review, fresh) {
    const button = get('approve'), output = get('review-status'), run = get('review-link'), pr = get('pr-link');
    if (!button) return;
    button.hidden = !fresh || !approvedRun || (review && !contentRetryable(review)) || recent(prepareRequested);
    run.hidden = !Number.isSafeInteger(review?.run_id) || review.run_id < 1;
    if (!run.hidden) run.href = 'https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/'+review.run_id;
    pr.hidden = !passed(review);
    if (!pr.hidden) pr.href = 'https://github.com/Yeruham81/Israel-Travel-Hub/pulls?q='+encodeURIComponent('is:pr head:content-review/'+draft.branch.split('/')[1]);
    output.textContent = !review || review.status === 'not_found' ? (recent(prepareRequested) ? 'Preparing review…' : '') : 'Review preparation: '+(review.status === 'completed' ? review.conclusion : review.status)+'.';
  }
  function showPublication(data) {
    publication = data;
    const panel = get('publication'), output = get('publication-status');
    if (!panel) return;
    panel.hidden = !data;
    get('publish').hidden = !data?.ready || recent(publishRequested);
    get('publish-retry').hidden = !data?.retry || recent(publishRequested);
    get('final-retry').hidden = !data?.retry_final || recent(publishRequested);
    get('live-link').hidden = !data?.published;
    if (!data) { output.textContent = ''; return; }
    const describe = run => !run || run.status === 'not_found' ? 'waiting' : run.status === 'completed' ? run.conclusion : run.status;
    const lines = ['Final checks: '+describe(data.final)];
    if (data.published) lines.push('Published successfully.');
    else if (data.merged) lines.push('Changes merged into MAIN.', 'Production validation: '+describe(data.production), 'Deployment: '+describe(data.deploy));
    else if (data.requested || recent(publishRequested) || active(data.publish)) lines.push('Request submitted. No live change confirmed yet.');
    else if (data.ready) lines.push('Ready to publish.');
    else if (!data.fresh) lines.push('Draft is stale. Reload after deployment and create a new draft.');
    else if (data.publish?.status === 'completed') lines.push('Publication result: '+data.publish.conclusion);
    if (data.retry) lines.push('Production publication can be retried.');
    if (data.retry_final) lines.push('Final checks did not pass. Retry checks before publication.');
    output.textContent = lines.join(' ');
    if (data.published) { finishPublication(data.deployed_commit); return; }
    if (data.merged) get('validation-status').textContent = 'Draft validated and merged.';
  }
  async function publicationStatus() {
    const params = new URLSearchParams({...draft,page:'content',publication_status:'1'});
    const response = await fetch('/admin/?'+params,{credentials:'same-origin',cache:'no-store',redirect:'error'});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Publication status unavailable.');
    showPublication(data);
  }
  async function requestReview() {
    if (!draft || !approvedRun || busy() || recent(prepareRequested)) return;
    approving = true; get('approve').disabled = true;
    try {
      const body = new URLSearchParams({...draft,action:'approve_content_review',csrf:root.dataset.csrf,validation_run_id:String(approvedRun)});
      const response = await fetch('/admin/?page=content',{method:'POST',body,credentials:'same-origin',cache:'no-store',redirect:'error'});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Review request not confirmed.');
      prepareRequested = Date.now();
      showReview(data,true);
    } catch (error) { get('review-status').textContent = error.message; }
    finally { approving = false; get('approve').disabled = false; schedule(); }
  }
  get('approve')?.addEventListener('click',requestReview);
  async function publishChanges(retry) {
    if (!draft || busy() || !publication?.head || recent(publishRequested) || !(retry === 'final' ? publication.retry_final : retry ? publication.retry : publication.ready)) return;
    if (!window.confirm(retry === 'final' ? 'Retry the final content checks? No publication will occur.' : retry ? 'Retry validation and deployment of the merged changes?' : 'Publish the verified text changes to the live website?')) return;
    publishing = true;
    get('publish').disabled = true; get('publish-retry').disabled = true; get('final-retry').disabled = true;
    try {
      const body = new URLSearchParams({...draft,action:'publish_content_review',csrf:root.dataset.csrf,
        review_sha:publication.head,confirm:'publish',retry:retry==='final'?'final':retry?'1':'0'});
      const response = await fetch('/admin/?page=content',{method:'POST',body,credentials:'same-origin',cache:'no-store',redirect:'error'});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Publication request not confirmed.');
      publishRequested = Date.now(); showPublication(data);
    } catch (error) { get('publication-status').textContent = error.message; }
    finally { publishing = false; get('publish').disabled = false; get('publish-retry').disabled = false; get('final-retry').disabled = false; schedule(); }
  }
  get('publish')?.addEventListener('click',()=>publishChanges(false));
  get('publish-retry')?.addEventListener('click',()=>publishChanges(true));
  get('final-retry')?.addEventListener('click',()=>publishChanges('final'));
  function setDraft(branch, draftCommit) {
    if (!/^content-draft\/[a-f0-9]{32}$/.test(branch) || !/^[a-f0-9]{40}$/.test(draftCommit)) return;
    draft = {branch,draft_commit:draftCommit};
    approvedRun = null; prepareRequested = 0; validateRequested = 0; publishRequested = 0;
    showReview(null,false); showPublication(null);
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
    if (!draft || busy()) { schedule(); return; }
    checking = true;
    let autoReview = false;
    const output = get('validation-status'), runLink = get('run-link');
    const start = get('validate'), refresh = get('refresh');
    start.disabled = true; refresh.disabled = true;
    if (dispatch) output.textContent = 'Requesting validation…';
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
      if (data.published === true) { finishPublication(data.deployed_commit); return; }
      if (data.status === 'requested') validateRequested = Date.now();
      const messages = {not_found:recent(validateRequested)?'Validation requested…':'No validation run found yet.',requested:'Validation requested…',queued:'Validation queued.',in_progress:'Validation running.',waiting:'Validation waiting.',pending:'Validation pending.',completed:'Validation result: '+data.conclusion};
      output.textContent = (messages[data.status] || 'Validation status: '+data.status) + (data.fresh ? '' : ' Draft base is no longer current.');
      runLink.hidden = !Number.isSafeInteger(data.run_id) || data.run_id < 1;
      if (!runLink.hidden) runLink.href = 'https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/'+data.run_id;
      start.disabled = !data.fresh || !contentRetryable(data) || recent(validateRequested);
      start.textContent = data.status === 'completed' && contentRetryable(data) ? 'Retry validation' : 'Validate draft';
      approvedRun = passed(data) && data.fresh && Number.isSafeInteger(data.run_id) ? data.run_id : null;
      showReview(data.review || null,data.fresh);
      if (passed(data.review)) await publicationStatus();
      autoReview = Boolean(approvedRun && data.review?.status === 'not_found' && !recent(prepareRequested));
    } catch (error) {
      output.textContent = error.message;
      start.disabled = false;
    } finally {
      checking = false; refresh.disabled = false;
    }
    if (autoReview) await requestReview();
    schedule();
  }
  get('validate')?.addEventListener('click',()=>checkValidation(true));
  get('refresh')?.addEventListener('click',()=>checkValidation(false));
  get('close-draft')?.addEventListener('click',()=>{
    if (!draft || busy()) return;
    if (publication?.merged && !publication.published || active(publication?.publish) || recent(publishRequested)) {
      get('publication-status').textContent = 'Publication is in progress; keep this draft open.'; return;
    }
    if (!window.confirm('Close this draft? No unpublished changes will be published. The saved draft remains in GitHub for audit.')) return;
    closeDraft('Draft closed. No further publication requested.');
  });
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
      if (reloadRequired) { get('save-status').textContent = 'Reload updated content before editing again.'; return; }
      selected = button; invalidate();
      fragment.value = button.querySelector('[data-text-original]').textContent;
      replacement.value = fragment.value; edit.hidden = false;
      status.textContent = 'Select the exact original fragment to change.';
      fragment.focus();
    });
  }
  for (const button of root.querySelectorAll('[data-text-restore-id]')) {
    button.addEventListener('click', () => {
      if (saving || checking || approving) { get('save-status').textContent = 'Another content operation is running.'; return; }
      if (reloadRequired) { get('save-status').textContent = 'Reload updated content before restoring text.'; return; }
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
    if (!selected || !original.trim()) { status.textContent = 'Select an original text or fragment first.'; return; }
    if (!selected.querySelector('[data-text-original]').textContent.includes(original)) {
      status.textContent = 'Original text must match the selected text exactly. Edit Replacement instead.'; return;
    }
    if (!next.trim() || original === next) { status.textContent = 'Enter a different, non-empty replacement.'; return; }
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
    if (reloadRequired) { status.textContent = 'Reload updated content before confirming changes.'; return; }
    const pages = contentScope(found.matches,current,scopeValue(),
      [...results.querySelectorAll('input:checked')].map(input=>input.value));
    pending.push({id:found.id,original:found.original,replacement:found.replacement,pages,scope:scopeValue()});
    updatePending(); invalidate(); edit.hidden = true;
  });
  get('save')?.addEventListener('click', async () => {
    const blocked = contentSaveBlocked({saving,busy:busy(),draft,pending:pending.length,reloadRequired});
    if (blocked) { get('save-status').textContent = blocked; return; }
    if (!window.confirm('Save and validate these text changes? This will not publish the website.')) return;
    saving = true; updatePending();
    let saved = false;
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
      saved = true;
      output.textContent = 'Draft saved. No content published.' + (data.audited ? '' : ' Audit record unavailable.');
    } catch (error) {
      output.textContent = 'Save not confirmed: ' + error.message + ' Check GitHub before retrying.';
    } finally {
      saving = false; updatePending();
    }
    if (saved) await checkValidation(true);
  });
  get('clear').addEventListener('click', () => {
    if (saving || !window.confirm('Discard all local content changes?')) return;
    pending.length=0; updatePending();
  });
  if (get('validation')) {
    const query = new URLSearchParams(window.location.search);
    const branch = query.get('draft_branch'), draftCommit = query.get('draft_commit');
    if (branch && draftCommit) { setDraft(branch,draftCommit); checkValidation(false); }
  }
}
for (const editor of document.querySelectorAll('[data-content-editor]')) initContentEditor(editor);
