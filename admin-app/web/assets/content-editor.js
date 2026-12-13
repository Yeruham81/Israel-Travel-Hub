'use strict';

// The local working copy never writes to storage or sends network requests.
function contentFindNext(source, needle, offset) {
  if (!needle) return -1;
  const index = source.indexOf(needle, offset);
  return index < 0 ? source.indexOf(needle) : index;
}

function contentChangedRegion(original, edited) {
  if (original === edited) return null;
  const before = original.split('\n');
  const after = edited.split('\n');
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start++;
  let endBefore = before.length, endAfter = after.length;
  while (endBefore > start && endAfter > start && before[endBefore - 1] === after[endAfter - 1]) {
    endBefore--; endAfter--;
  }
  return { start: start + 1, endBefore, endAfter,
    before: before.slice(start, endBefore).join('\n'), after: after.slice(start, endAfter).join('\n') };
}

function initContentEditor(root) {
  const field = root.querySelector('[data-editor-source]');
  const tools = root.querySelector('[data-editor-tools]');
  const find = root.querySelector('[data-editor-find]');
  const replacement = root.querySelector('[data-editor-replacement]');
  const status = root.querySelector('[data-editor-status]');
  const diff = root.querySelector('[data-editor-diff]');
  const original = field.value;
  const dirty = () => field.value !== original;
  const leave = event => { event.preventDefault(); event.returnValue = ''; };
  const update = () => {
    diff.hidden = true;
    status.textContent = dirty() ? 'Unsaved local edits · Nothing has been sent to GitHub.' : 'No changes · Saving is not enabled yet.';
    if (dirty()) window.addEventListener('beforeunload', leave);
    else window.removeEventListener('beforeunload', leave);
  };
  field.readOnly = false;
  tools.hidden = false;
  field.addEventListener('input', update);
  root.querySelector('[data-editor-next]').addEventListener('click', () => {
    if (!find.value) { status.textContent = 'Enter text to find.'; return; }
    const index = contentFindNext(field.value, find.value, field.selectionEnd);
    if (index < 0) { status.textContent = 'No matching text.'; return; }
    field.focus(); field.setSelectionRange(index, index + find.value.length);
    status.textContent = 'Match selected. Replace only this occurrence.';
  });
  root.querySelector('[data-editor-replace]').addEventListener('click', () => {
    if (!find.value || field.value.slice(field.selectionStart, field.selectionEnd) !== find.value) {
      status.textContent = 'Use Find next to select the exact text first.'; return;
    }
    field.setRangeText(replacement.value, field.selectionStart, field.selectionEnd, 'end');
    field.focus(); update();
  });
  root.querySelector('[data-editor-compare]').addEventListener('click', () => {
    const region = contentChangedRegion(original, field.value);
    if (!region) { status.textContent = 'No changes to compare.'; diff.hidden = true; return; }
    const bounded = value => value.length > 60000 ? value.slice(0, 60000) + '\n[Comparison truncated]' : value;
    root.querySelector('[data-editor-diff-range]').textContent =
      'First changed line: ' + region.start + ' · Original through line ' + region.endBefore + ' · Edited through line ' + region.endAfter;
    root.querySelector('[data-editor-before]').textContent = bounded(region.before);
    root.querySelector('[data-editor-after]').textContent = bounded(region.after);
    diff.hidden = false;
  });
  root.querySelector('[data-editor-reset]').addEventListener('click', () => {
    if (dirty() && !window.confirm('Discard all local edits to this file?')) return;
    field.value = original; update();
  });
  update();
}

for (const editor of document.querySelectorAll('[data-content-editor]')) initContentEditor(editor);
