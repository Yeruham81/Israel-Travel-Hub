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
