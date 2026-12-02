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
