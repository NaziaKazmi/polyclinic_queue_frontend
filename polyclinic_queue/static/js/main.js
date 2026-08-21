// ── Live queue polling (runs on queue_display page) ──────────────────────────
function pollQueue() {
  fetch('/api/queue-status')
    .then(r => r.json())
    .then(data => {
      // Update priority badge in navbar if it exists
      const badge = document.getElementById('priority-count');
      if (badge && data.counts) {
        badge.textContent = data.counts.priority;
        badge.style.display = data.counts.priority > 0 ? 'inline' : 'none';
      }
    })
    .catch(() => {});  // fail silently — page refresh handles it
}

// Poll every 30 seconds on queue display page
if (window.location.pathname.includes('queue-display')) {
  setInterval(pollQueue, 30000);
}

// ── Auto-dismiss flash alerts after 5 seconds ─────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    document.querySelectorAll('.alert').forEach(el => {
      const bsAlert = bootstrap.Alert.getOrCreateInstance(el);
      bsAlert.close();
    });
  }, 5000);
});

// ── Confirm before dangerous actions ─────────────────────────────────────────
document.querySelectorAll('[data-confirm]').forEach(btn => {
  btn.addEventListener('click', e => {
    if (!confirm(btn.dataset.confirm)) e.preventDefault();
  });
});
