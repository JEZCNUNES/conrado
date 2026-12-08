// Seção "Serviços": tocar numa especialidade filtra a agenda e rola até ela.
(() => {
  const grid = document.querySelector('.sv-grid');
  if (!grid) return;
  grid.addEventListener('click', (e) => {
    const btn = e.target.closest('.sv-chip');
    if (!btn) return;
    grid.querySelectorAll('.sv-chip.is-active').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    document.dispatchEvent(new CustomEvent('pa:specialty', {
      detail: { label: btn.textContent.trim(), pattern: btn.dataset.q }
    }));
    const target = document.getElementById('proximos-atendimentos');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
})();
