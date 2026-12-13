// Lanterntide fish artist: every species is painted procedurally — a tapered
// body with a wagging tail, fins, an eye, and its pattern (bands, spots,
// scales, koi blotches, a crown, a crescent moon...) clipped inside the body.
// The same painter draws ambient swimmers under the surface, the fish on the
// line, catch-card portraits and journal silhouettes.

/** Trace the body outline for a fish of length L centred on the origin, nose +x. */
function bodyPath(ctx, L, pattern) {
  const h = L * (pattern === 'eel' ? 0.13 : pattern === 'pike' ? 0.2 : 0.34);
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.28, -h * 0.62, -L * 0.18, -h * 0.58, -L * 0.42, -h * 0.14);
  ctx.lineTo(-L * 0.42, h * 0.14);
  ctx.bezierCurveTo(-L * 0.18, h * 0.58, L * 0.28, h * 0.62, L * 0.5, 0);
  ctx.closePath();
  return h;
}

function paintPattern(ctx, species, L, h, t) {
  const [back, , accent] = species.paint;
  ctx.save();
  bodyPath(ctx, L, species.pattern);
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.strokeStyle = accent;
  switch (species.pattern) {
    case 'bands':
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 5; i++) {
        const x = L * (0.3 - i * 0.17);
        ctx.beginPath();
        ctx.ellipse(x, 0, L * 0.045, h * 0.62, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'stripe':
      ctx.globalAlpha = 0.8;
      ctx.fillRect(-L * 0.45, -h * 0.1, L * 0.95, h * 0.2);
      break;
    case 'spots':
      ctx.globalAlpha = 0.65;
      for (let i = 0; i < 16; i++) {
        const x = -L * 0.38 + ((i * 37) % 80) / 100 * L * 0.85;
        const y = (((i * 53) % 60) / 100 - 0.3) * h * 1.1;
        ctx.beginPath();
        ctx.arc(x, y, L * 0.028, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'scales':
      ctx.globalAlpha = 0.35;
      ctx.lineWidth = Math.max(1, L * 0.012);
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 7; col++) {
          const x = -L * 0.36 + col * L * 0.13 + (row % 2) * L * 0.06;
          const y = -h * 0.36 + row * h * 0.24;
          ctx.beginPath();
          ctx.arc(x, y, L * 0.07, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
      break;
    case 'koi':
      ctx.globalAlpha = 0.9;
      for (const [bx, by, br] of [[0.22, -0.12, 0.16], [-0.05, 0.14, 0.2], [-0.3, -0.08, 0.13]]) {
        ctx.beginPath();
        ctx.ellipse(L * bx, h * by, L * br * 0.55, h * br * 1.1, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'pike':
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = accent;
      for (let i = 0; i < 12; i++) {
        const x = -L * 0.4 + (i / 12) * L * 0.8;
        ctx.beginPath();
        ctx.ellipse(x, ((i % 3) - 1) * h * 0.22, L * 0.05, h * 0.1, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'glass':
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, L * 0.014);
      ctx.beginPath();
      ctx.moveTo(-L * 0.4, 0);
      ctx.quadraticCurveTo(0, h * 0.12, L * 0.46, 0);
      ctx.stroke();
      break;
    case 'moon': {
      ctx.globalAlpha = 0.95;
      ctx.beginPath();
      ctx.arc(L * 0.05, 0, h * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = species.paint[1];
      ctx.beginPath();
      ctx.arc(L * 0.12, -h * 0.1, h * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'aurora': {
      const grad = ctx.createLinearGradient(-L * 0.4, -h * 0.5, L * 0.4, h * 0.5);
      grad.addColorStop(0, 'rgba(127,224,196,0.75)');
      grad.addColorStop(0.5, 'rgba(199,146,234,0.75)');
      grad.addColorStop(1, 'rgba(93,185,232,0.75)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(-L * 0.5, -h * 0.6, L, h * 1.2);
      break;
    }
    case 'firefly':
      for (let i = 0; i < 9; i++) {
        const x = -L * 0.36 + ((i * 41) % 75) / 100 * L * 0.85;
        const y = (((i * 29) % 55) / 100 - 0.27) * h;
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * 2.4 + i * 1.7));
        ctx.globalAlpha = pulse;
        ctx.shadowColor = accent;
        ctx.shadowBlur = L * 0.09;
        ctx.beginPath();
        ctx.arc(x, y, L * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      break;
    case 'sturgeon':
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = back;
      for (let i = 0; i < 6; i++) {
        const x = L * (0.3 - i * 0.14);
        ctx.beginPath();
        ctx.moveTo(x, -h * 0.34);
        ctx.lineTo(x - L * 0.05, -h * 0.05);
        ctx.lineTo(x + L * 0.05, -h * 0.05);
        ctx.closePath();
        ctx.fill();
      }
      break;
    default:
      break;
  }
  ctx.restore();
}

/**
 * Draw one fish. opts: { dir (1 right, -1 left), alpha, silhouette (dark
 * shape for locked journal entries / deep shadows), flop (0..1 thrash),
 * glow (lantern rim light strength) }.
 */
export function drawFish(ctx, species, x, y, length, t, opts = {}) {
  const dir = opts.dir ?? 1;
  const flop = opts.flop ?? 0;
  const wag = Math.sin(t * (5 + flop * 14)) * (0.16 + flop * 0.5);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.rotate(wag * 0.22 + (opts.tilt ?? 0));
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;

  const L = length;
  const [back, belly, accent] = species.paint;
  const body = opts.silhouette ? '#141d33' : null;

  // Tail fin, wagging behind the body.
  ctx.save();
  ctx.translate(-L * 0.4, 0);
  ctx.rotate(wag);
  ctx.fillStyle = body ?? accent;
  ctx.globalAlpha *= opts.silhouette ? 1 : 0.78;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-L * 0.16, -L * 0.15, -L * 0.21, -L * 0.19);
  ctx.quadraticCurveTo(-L * 0.13, 0, -L * 0.21, L * 0.19);
  ctx.quadraticCurveTo(-L * 0.16, L * 0.15, 0, 0);
  ctx.fill();
  ctx.restore();

  // Dorsal fin.
  const h = L * (species.pattern === 'eel' ? 0.13 : species.pattern === 'pike' ? 0.2 : 0.34);
  ctx.fillStyle = body ?? back;
  ctx.beginPath();
  ctx.moveTo(L * 0.14, -h * 0.44);
  ctx.quadraticCurveTo(-L * 0.05, -h * 0.95, -L * 0.26, -h * 0.42);
  ctx.quadraticCurveTo(-L * 0.05, -h * 0.3, L * 0.14, -h * 0.44);
  ctx.fill();

  // Body with a back-to-belly gradient.
  if (opts.glow && !opts.silhouette) {
    ctx.shadowColor = 'rgba(255,205,110,0.9)';
    ctx.shadowBlur = 18 * opts.glow;
  }
  const grad = ctx.createLinearGradient(0, -h * 0.6, 0, h * 0.6);
  grad.addColorStop(0, body ?? back);
  grad.addColorStop(0.55, body ?? belly);
  grad.addColorStop(1, body ?? belly);
  ctx.fillStyle = grad;
  bodyPath(ctx, L, species.pattern);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (!opts.silhouette) paintPattern(ctx, species, L, h, t);

  // Pectoral fin.
  ctx.fillStyle = body ?? accent;
  ctx.globalAlpha *= 0.8;
  ctx.save();
  ctx.translate(L * 0.16, h * 0.22);
  ctx.rotate(0.7 + Math.sin(t * 6) * 0.25);
  ctx.beginPath();
  ctx.ellipse(-L * 0.06, 0, L * 0.09, L * 0.035, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.globalAlpha = opts.alpha ?? 1;

  if (!opts.silhouette) {
    // Gill curve and eye.
    ctx.strokeStyle = 'rgba(20,26,40,0.35)';
    ctx.lineWidth = Math.max(1, L * 0.012);
    ctx.beginPath();
    ctx.arc(L * 0.26, 0, h * 0.42, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = '#10141f';
    ctx.beginPath();
    ctx.arc(L * 0.36, -h * 0.14, Math.max(1.6, L * 0.035), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(L * 0.37, -h * 0.18, Math.max(0.8, L * 0.014), 0, Math.PI * 2);
    ctx.fill();
    // Whiskers for the catfish, a crown for the Sunken King.
    if (species.pattern === 'catfish') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1, L * 0.01);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L * 0.47, h * 0.08 * s);
        ctx.quadraticCurveTo(L * 0.62, h * 0.3 * s, L * 0.55, h * 0.55 * s);
        ctx.stroke();
      }
    }
    if (species.pattern === 'crown') {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      const cx = L * 0.3, cy = -h * 0.52, w = L * 0.16;
      ctx.moveTo(cx - w / 2, cy);
      ctx.lineTo(cx - w / 2, cy - L * 0.09);
      ctx.lineTo(cx - w / 6, cy - L * 0.04);
      ctx.lineTo(cx, cy - L * 0.12);
      ctx.lineTo(cx + w / 6, cy - L * 0.04);
      ctx.lineTo(cx + w / 2, cy - L * 0.09);
      ctx.lineTo(cx + w / 2, cy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}
