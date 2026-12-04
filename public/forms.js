'use strict';
for (const form of document.querySelectorAll('form[data-form]')) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const button = form.querySelector('button[type=submit]');
    const status = form.querySelector('.form-status');
    button.disabled = true;
    status.hidden = false;
    status.dataset.error = 'false';
    status.textContent = 'Submitting…';
    try {
      const data = Object.fromEntries(new FormData(form));
      const response = await fetch(form.action, {
        method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data)
      });
      const result = await response.json();
      status.textContent = result.message || 'Unable to complete your request.';
      status.dataset.error = String(!response.ok);
      if (response.ok) form.reset();
    } catch {
      status.dataset.error = 'true';
      status.textContent = 'Unable to connect. Please try again.';
    } finally { button.disabled = false; }
  });
}
