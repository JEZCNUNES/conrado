// Fotos da clínica (versão compacta): miniaturas leves numa faixa horizontal;
// tocar/clicar abre a foto grande por cima da página.
// Navegação: setas, teclado (← → Esc) e deslizar o dedo.
(() => {
  const thumbs = Array.from(document.querySelectorAll('.hp-thumb'));
  const dlg = document.getElementById('photoViewer');
  if (!thumbs.length || !dlg || typeof dlg.showModal !== 'function') return;

  const img = dlg.querySelector('.pv-img');
  const text = dlg.querySelector('.pv-text');
  const count = dlg.querySelector('.pv-count');
  let index = 0;
  let opener = null;

  function show(i) {
    index = (i + thumbs.length) % thumbs.length;
    const t = thumbs[index];
    img.classList.add('is-loading');
    img.onload = () => img.classList.remove('is-loading');
    img.src = t.dataset.full;
    img.alt = t.dataset.caption || '';
    text.textContent = t.dataset.caption || '';
    count.textContent = `${index + 1} de ${thumbs.length}`;
    // pré-carrega a próxima foto
    const next = new Image();
    next.src = thumbs[(index + 1) % thumbs.length].dataset.full;
  }

  thumbs.forEach((t, i) => t.addEventListener('click', () => {
    opener = t;
    show(i);
    dlg.showModal();
    document.documentElement.classList.add('pv-open');
  }));

  dlg.querySelector('.pv-prev').addEventListener('click', () => show(index - 1));
  dlg.querySelector('.pv-next').addEventListener('click', () => show(index + 1));
  dlg.querySelector('.pv-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => {
    document.documentElement.classList.remove('pv-open');
    opener?.focus({ preventScroll: true });
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
  });

  let x0 = null, y0 = null;
  dlg.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  dlg.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) show(index + (dx < 0 ? 1 : -1));
    else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.4) dlg.close(); // arrastar para baixo fecha
    x0 = null;
  }, { passive: true });
})();
