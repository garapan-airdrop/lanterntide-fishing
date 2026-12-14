// fishart.js — procedural fish painter. Every species is drawn from its
// shape + palette with canvas paths: body silhouette, tail, fins, eye,
// markings per shape family, and shiny/prismatic treatments. Used by the
// catch card, the Atlas journal, the aquarium and jumping-fish splashes.

import { TAU, clamp } from './rng.js';

const SHAPE = {
  perch:   { depth: 0.42, tail: 0.30, snout: 0.10 },
  trout:   { depth: 0.34, tail: 0.30, snout: 0.16 },
  catfish: { depth: 0.40, tail: 0.26, snout: 0.06 },
  eel:     { depth: 0.20, tail: 0.16, snout: 0.10 },
  ray:     { depth: 0.16, tail: 0.55, snout: 0.02 },
  shark:   { depth: 0.36, tail: 0.38, snout: 0.22 },
  koi:     { depth: 0.38, tail: 0.36, snout: 0.08 },
  puffer:  { depth: 0.78, tail: 0.18, snout: 0.02 },
  flat:    { depth: 0.62, tail: 0.24, snout: 0.04 },
  long:    { depth: 0.26, tail: 0.28, snout: 0.20 },
  round:   { depth: 0.52, tail: 0.26, snout: 0.05 },
  spiky:   { depth: 0.50, tail: 0.24, snout: 0.05 },
};

function bodyPath(ctx, len, depth, snout) {
  const h = len * depth;
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);                                   // tail joint
  ctx.bezierCurveTo(-len * 0.28, -h * 0.62, len * 0.12, -h * 0.58, len * (0.5 - snout), -h * 0.16);
  ctx.quadraticCurveTo(len * 0.5, 0, len * (0.5 - snout), h * 0.16); // snout
  ctx.bezierCurveTo(len * 0.12, h * 0.58, -len * 0.28, h * 0.62, -len / 2, 0);
  ctx.closePath();
}

function tailPath(ctx, len, depth, tailLen, wag) {
  const h = len * depth;
  const tx = -len / 2;
  ctx.beginPath();
  ctx.moveTo(tx + 2, 0);
  ctx.quadraticCurveTo(tx - len * tailLen * 0.7, -h * 0.75 + wag, tx - len * tailLen, -h * 0.95 + wag);
  ctx.quadraticCurveTo(tx - len * tailLen * 0.55, wag * 0.4, tx - len * tailLen, h * 0.95 + wag);
  ctx.quadraticCurveTo(tx - len * tailLen * 0.7, h * 0.75 + wag, tx + 2, 0);
  ctx.closePath();
}

export function drawFish(ctx, x, y, len, sp, opts = {}) {
  const { variant = 'normal', flip = false, t = 0, silhouette = false, alpha = 1 } = opts;
  const shape = SHAPE[sp.shape] || SHAPE.round;
  const [body, fin, accent] = sp.palette;
  const wag = Math.sin(t * 6 + x * 0.01) * len * 0.045;
  const h = len * shape.depth;

  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;
  ctx.rotate(Math.sin(t * 3.1 + x * 0.02) * 0.04);

  if (silhouette) {
    ctx.fillStyle = 'rgba(10,30,42,0.85)';
    tailPath(ctx, len, shape.depth, shape.tail, wag); ctx.fill();
    bodyPath(ctx, len, shape.depth, shape.snout); ctx.fill();
    ctx.restore();
    return;
  }

  // Tail fin (behind body)
  const tailGrad = ctx.createLinearGradient(-len / 2, 0, -len / 2 - len * shape.tail, 0);
  tailGrad.addColorStop(0, fin);
  tailGrad.addColorStop(1, accent);
  ctx.fillStyle = tailGrad;
  ctx.globalAlpha = alpha * 0.92;
  tailPath(ctx, len, shape.depth, shape.tail, wag);
  ctx.fill();
  ctx.globalAlpha = alpha;

  // Dorsal fin
  ctx.fillStyle = fin;
  ctx.beginPath();
  if (sp.shape === 'shark' || sp.shape === 'flat') {
    ctx.moveTo(-len * 0.05, -h * 0.42);
    ctx.quadraticCurveTo(len * 0.08, -h * 1.05, len * 0.22, -h * 0.4);
  } else if (sp.shape !== 'eel' && sp.shape !== 'ray') {
    ctx.moveTo(-len * 0.22, -h * 0.44);
    ctx.quadraticCurveTo(len * 0.02, -h * 0.92, len * 0.26, -h * 0.42);
  }
  ctx.quadraticCurveTo(len * 0.02, -h * 0.3, -len * 0.22, -h * 0.44);
  ctx.fill();

  // Body with vertical gradient
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.55, body);
  grad.addColorStop(1, accent);
  ctx.fillStyle = grad;
  bodyPath(ctx, len, shape.depth, shape.snout);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(1, len * 0.012);
  ctx.stroke();

  // Markings, clipped to the body
  ctx.save();
  bodyPath(ctx, len, shape.depth, shape.snout);
  ctx.clip();
  drawMarkings(ctx, len, h, sp, fin, accent, t);
  // Belly light
  const belly = ctx.createLinearGradient(0, 0, 0, h / 2);
  belly.addColorStop(0, 'rgba(255,255,255,0)');
  belly.addColorStop(1, 'rgba(255,255,255,0.35)');
  ctx.fillStyle = belly;
  ctx.fillRect(-len / 2, 0, len, h / 2);
  ctx.restore();

  // Scale arcs over the flank (skipped on eel/ray/puffer smooth skins)
  if (!['eel', 'ray', 'puffer'].includes(sp.shape) && len > 56) {
    ctx.save();
    bodyPath(ctx, len, shape.depth, shape.snout);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.20)';
    ctx.lineWidth = Math.max(1, len * 0.01);
    const cols = 7, rows = 4;
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const sx = -len * 0.36 + c * len * 0.115 + (r % 2) * len * 0.05;
        const sy = -h * 0.34 + r * h * 0.23;
        ctx.beginPath();
        ctx.arc(sx, sy, len * 0.055, -0.5, Math.PI * 0.72);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.13)';
    for (let c = 0; c < cols; c++) {
      const sx = -len * 0.36 + c * len * 0.115;
      ctx.beginPath();
      ctx.arc(sx, h * 0.3, len * 0.055, Math.PI * 0.9, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Pectoral fin
  ctx.fillStyle = fin;
  ctx.globalAlpha = alpha * 0.9;
  ctx.beginPath();
  ctx.moveTo(len * 0.16, h * 0.12);
  ctx.quadraticCurveTo(len * 0.02, h * 0.52, -len * 0.1, h * 0.44);
  ctx.quadraticCurveTo(len * 0.04, h * 0.2, len * 0.16, h * 0.12);
  ctx.fill();
  ctx.globalAlpha = alpha;

  // Fin rays on tail and dorsal, for larger renders
  if (len > 72 && sp.shape !== 'eel') {
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = Math.max(1, len * 0.009);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-len * 0.46, i * h * 0.07);
      ctx.quadraticCurveTo(
        -len * (0.46 + shape.tail * 0.55), i * h * 0.3 + wag * 0.6,
        -len * (0.46 + shape.tail * 0.94), i * h * 0.42 + wag,
      );
      ctx.stroke();
    }
    if (sp.shape !== 'ray') {
      for (let i = 0; i < 4; i++) {
        const fx = -len * 0.14 + i * len * 0.11;
        ctx.beginPath();
        ctx.moveTo(fx, -h * 0.4);
        ctx.quadraticCurveTo(fx + len * 0.03, -h * 0.68, fx + len * 0.07, -h * 0.8);
        ctx.stroke();
      }
    }
  }

  // Gill curve
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = Math.max(1, len * 0.014);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, h * 0.34, -1.1, 1.1);
  ctx.stroke();

  // Catfish whiskers
  if (sp.shape === 'catfish') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1.2, len * 0.016);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.44, s * h * 0.08);
      ctx.quadraticCurveTo(len * 0.62, s * h * 0.3, len * 0.78, s * h * (0.42 + Math.sin(t * 4) * 0.05));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(len * 0.42, s * h * 0.16);
      ctx.quadraticCurveTo(len * 0.55, s * h * 0.44, len * 0.66, s * h * 0.6);
      ctx.stroke();
    }
  }
  // Puffer / spiky spines
  if (sp.shape === 'puffer' || sp.shape === 'spiky') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = Math.max(1, len * 0.014);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const rx = Math.cos(a) * len * 0.42, ry = Math.sin(a) * h * 0.48;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.cos(a) * len * 0.09, ry + Math.sin(a) * len * 0.09);
      ctx.stroke();
    }
  }
  // Ray tail whip
  if (sp.shape === 'ray') {
    ctx.strokeStyle = fin;
    ctx.lineWidth = Math.max(1.2, len * 0.018);
    ctx.beginPath();
    ctx.moveTo(-len * 0.48, 0);
    ctx.quadraticCurveTo(-len * 0.8, wag * 2, -len * 1.05, wag * 3);
    ctx.stroke();
  }

  // Eye
  const eyeX = len * (0.36 - shape.snout * 0.4), eyeY = -h * 0.14, eyeR = clamp(len * 0.045, 2, 7);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(eyeX, eyeY, eyeR, 0, TAU); ctx.fill();
  ctx.fillStyle = '#14202a';
  ctx.beginPath(); ctx.arc(eyeX + eyeR * 0.25, eyeY, eyeR * 0.58, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(eyeX + eyeR * 0.45, eyeY - eyeR * 0.3, eyeR * 0.22, 0, TAU); ctx.fill();

  // Mouth
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = Math.max(1, len * 0.013);
  ctx.beginPath();
  ctx.arc(len * 0.47, h * 0.05, len * 0.045, 0.4, 2.2);
  ctx.stroke();

  if (variant !== 'normal') drawVariantGlow(ctx, len, h, variant, t);
  ctx.restore();
}

function drawMarkings(ctx, len, h, sp, fin, accent, t) {
  ctx.globalAlpha *= 0.55;
  ctx.fillStyle = fin;
  const kind = sp.shape;
  if (kind === 'perch' || kind === 'flat' || kind === 'spiky') {
    // Vertical bars
    for (let i = 0; i < 5; i++) {
      const bx = -len * 0.34 + i * len * 0.16;
      ctx.beginPath();
      ctx.ellipse(bx, 0, len * 0.035, h * 0.52, 0.18, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'trout' || kind === 'koi') {
    // Spots / patches
    ctx.fillStyle = accent;
    const spots = [[-0.3, -0.18], [-0.12, 0.14], [0.02, -0.22], [0.16, 0.1], [-0.22, 0.24], [0.26, -0.1], [-0.4, 0.05]];
    for (const [sx, sy] of spots) {
      ctx.beginPath();
      ctx.ellipse(sx * len, sy * h, len * (kind === 'koi' ? 0.09 : 0.032), h * (kind === 'koi' ? 0.2 : 0.09), 0.4, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'long' || kind === 'shark' || kind === 'eel') {
    // Lateral stripe
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.05, len * 0.46, h * 0.1, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.ellipse(-len * 0.05, -h * 0.3, len * 0.4, h * 0.16, 0, 0, TAU);
    ctx.fill();
  } else if (kind === 'round') {
    ctx.fillStyle = accent;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-len * 0.28 + i * len * 0.19, (i % 2 ? -1 : 1) * h * 0.16, len * 0.045, 0, TAU);
      ctx.fill();
    }
  } else if (kind === 'catfish' || kind === 'ray') {
    ctx.fillStyle = accent;
    for (let i = 0; i < 7; i++) {
      const px = -len * 0.38 + (i % 4) * len * 0.22;
      const py = (Math.floor(i / 4) - 0.5) * h * 0.5 + Math.sin(i * 2.4) * h * 0.1;
      ctx.beginPath(); ctx.arc(px, py, len * 0.028, 0, TAU); ctx.fill();
    }
  } else if (kind === 'puffer') {
    ctx.fillStyle = fin;
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996; // golden angle scatter
      ctx.beginPath();
      ctx.arc(Math.cos(a) * len * 0.3, Math.sin(a) * h * 0.32, len * 0.04, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha /= 0.55;
  void t;
}

function drawVariantGlow(ctx, len, h, variant, t) {
  const prismatic = variant === 'prismatic';
  const hue = prismatic ? (t * 140) % 360 : 46;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grad = ctx.createRadialGradient(0, 0, len * 0.1, 0, 0, len * 0.75);
  grad.addColorStop(0, `hsla(${hue}, 100%, 72%, ${prismatic ? 0.5 : 0.38})`);
  grad.addColorStop(1, `hsla(${hue}, 100%, 60%, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, len * 0.78, h * 0.95, 0, 0, TAU);
  ctx.fill();
  // Sparkles
  ctx.fillStyle = `hsla(${hue}, 100%, 85%, 0.95)`;
  for (let i = 0; i < (prismatic ? 14 : 9); i++) {
    const a = i * 2.39996 + t * 1.6;
    const r = len * (0.34 + 0.2 * Math.sin(t * 2.4 + i * 1.7));
    const sx = Math.cos(a) * r, sy = Math.sin(a) * r * 0.55;
    const s = 2.4 + Math.sin(t * 5 + i * 2.1) * 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy - s * 2); ctx.lineTo(sx + s * 0.6, sy); ctx.lineTo(sx, sy + s * 2); ctx.lineTo(sx - s * 0.6, sy);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Small helper: render a species into a fresh offscreen canvas (Atlas cards).
export function fishThumbnail(sp, variant = 'normal', w = 236, h = 124) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  drawFish(ctx, w / 2, h / 2, w * 0.72, sp, { variant, t: 1.3 });
  return c;
}
