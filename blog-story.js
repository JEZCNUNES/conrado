// Story 1080x1920 de um artigo do blog, no estilo da arte da clínica:
// fundo claro com degradê verde-água, arcos, logo CA, foto arredondada,
// faixa verde com o título e caixa branca com o resumo.
const W = 1080, H = 1920;
const TEAL = '#5e9190';
const STROKE = '#459694';
const INK = '#1f2a2d';
const SANS = 'Inter, "Helvetica Neue", Arial, sans-serif';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (/^https?:/i.test(src) && !src.startsWith(location.origin)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível carregar a imagem: ' + src));
    img.src = src;
  });
}

function roundRect(ctx, x, y, w, h, r) {
  const [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r];
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
  ctx.lineTo(x + w, y + h - br); ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  ctx.lineTo(x + bl, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
  ctx.lineTo(x, y + tl); ctx.quadraticCurveTo(x, y, x + tl, y);
  ctx.closePath();
}

// Quebra o texto em linhas que caibam em maxW
function wrap(ctx, text, maxW) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width <= maxW || !line) line = test;
    else { lines.push(line); line = w; }
  }
  if (line) lines.push(line);
  return lines;
}

// Maior fonte (entre max e min) em que o texto cabe em maxLines.
// Nunca corta texto: se nem no tamanho mínimo couber, usa quantas linhas forem precisas.
function fitText(ctx, text, { weight, max, min, maxW, maxLines }) {
  for (let s = max; s >= min; s -= 1) {
    ctx.font = `${weight} ${s}px ${SANS}`;
    const lines = wrap(ctx, text, maxW);
    if (lines.length <= maxLines) return { size: s, lines };
  }
  ctx.font = `${weight} ${min}px ${SANS}`;
  return { size: min, lines: wrap(ctx, text, maxW) };
}

// Escolhe um texto de apoio curto: resumo do artigo, até ~2 frases
function supportText(post) {
  let t = String(post.excerpt || '').replace(/\s+/g, ' ').trim();
  if (!t && post.content) {
    const d = document.createElement('div'); d.innerHTML = post.content;
    t = (d.querySelector('p')?.textContent || d.textContent || '').replace(/\s+/g, ' ').trim();
  }
  if (t.length > 190) {
    const sentences = t.match(/[^.!?]+[.!?]+/g) || [t];
    let out = '';
    for (const s of sentences) { if ((out + s).length > 190) break; out += s; }
    t = out.trim() || t;
  }
  return t;
}

function drawBackground(ctx) {
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  // degradê verde-água do canto superior esquerdo
  let g = ctx.createLinearGradient(0, 0, 760, 900);
  g.addColorStop(0, 'rgba(120, 172, 171, 0.85)');
  g.addColorStop(0.45, 'rgba(160, 199, 198, 0.45)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // e do canto inferior direito
  g = ctx.createLinearGradient(W, H, 380, 1250);
  g.addColorStop(0, 'rgba(150, 190, 190, 0.85)');
  g.addColorStop(0.5, 'rgba(190, 216, 215, 0.4)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // arcos
  ctx.strokeStyle = STROKE; ctx.lineWidth = 5;
  [[1125, -40, 280], [1290, 400, 285], [-235, 1860, 300]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  });
}

function drawCover(ctx, img, x, y, w, h, r) {
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

export async function renderBlogStory(post, canvas = document.createElement('canvas')) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  try { await document.fonts?.load(`700 52px Inter`); await document.fonts?.load(`400 46px Inter`); } catch { /* usa a fonte reserva */ }

  const [logo, photo] = await Promise.all([
    loadImage('assets/logo-ca-arte.png'),
    loadImage(post.coverImage || 'assets/clinica/consultorio-01.jpg')
      .catch(() => loadImage('assets/clinica/consultorio-01.jpg'))
  ]);

  drawBackground(ctx);

  // logo
  const lh = 118, lw = logo.width * (lh / logo.height);
  ctx.drawImage(logo, (W - lw) / 2, 142, lw, lh);

  // foto
  const PX = 72, PY = 356, PW = 936, PH = 1036;
  drawCover(ctx, photo, PX, PY, PW, PH, 48);

  // textos (medidos antes para ajustar a altura das caixas)
  const BX = 136, BW = 808, PAD = 56;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const title = fitText(ctx, post.title, { weight: 700, max: 58, min: 38, maxW: BW - PAD * 2, maxLines: 3 });
  const titleLH = Math.round(title.size * 1.18);
  const titleH = Math.max(178, title.lines.length * titleLH + 70);

  const body = supportText(post);
  const bodyFit = body ? fitText(ctx, body, { weight: 400, max: 48, min: 34, maxW: BW - PAD * 2, maxLines: 5 }) : null;
  const bodyLH = bodyFit ? Math.round(bodyFit.size * 1.22) : 0;
  const bodyH = bodyFit ? Math.max(260, bodyFit.lines.length * bodyLH + 120) : 0;

  // a faixa do título começa sobre a parte de baixo da foto, como na arte
  const TY = Math.min(1076, H - 150 - titleH - bodyH);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.12)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 8;
  roundRect(ctx, BX, TY, BW, titleH + bodyH, [40, 40, 40, 40]);
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();

  roundRect(ctx, BX, TY, BW, titleH, bodyH ? [40, 40, 0, 0] : [40, 40, 40, 40]);
  ctx.fillStyle = TEAL; ctx.fill();

  ctx.fillStyle = '#fff';
  ctx.font = `700 ${title.size}px ${SANS}`;
  const tBlock = title.lines.length * titleLH;
  let ty = TY + (titleH - tBlock) / 2 + title.size * 0.92;
  title.lines.forEach((l) => { ctx.fillText(l, W / 2, ty); ty += titleLH; });

  if (bodyFit) {
    ctx.fillStyle = INK;
    ctx.font = `400 ${bodyFit.size}px ${SANS}`;
    const bBlock = bodyFit.lines.length * bodyLH;
    let by = TY + titleH + (bodyH - bBlock) / 2 + bodyFit.size * 0.9;
    bodyFit.lines.forEach((l) => { ctx.fillText(l, W / 2, by); by += bodyLH; });
  }
  return canvas;
}

export function storyFileName(post) {
  const slug = String(post.slug || post.title || 'materia').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  return `story-${slug || 'materia'}.png`;
}
