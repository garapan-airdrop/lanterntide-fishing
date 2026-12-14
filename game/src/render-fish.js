// render-fish.js — procedural fish portraits. One painter, 48 species: body
// shape, palette and pattern come from the species data, so a Glass Pike and
// a Grandmother Lantern never look like recolours of each other.

import { clamp, TAU } from "./fishing-logic.js";

// height is the half-height: total body depth is 2 * height * size.
const SHAPE_PROFILES = {
  round:  { len: 1.05, height: 0.3, tail: 0.32, snout: 0.2 },
  long:   { len: 1.5, height: 0.19, tail: 0.28, snout: 0.34 },
  flat:   { len: 1.1, height: 0.38, tail: 0.22, snout: 0.14 },
  eel:    { len: 1.85, height: 0.11, tail: 0.15, snout: 0.3 },
  spiky:  { len: 1.25, height: 0.25, tail: 0.28, snout: 0.26 },
};

function bodyPath(ctx, len, h, profile, wiggle) {
  const noseX = len * 0.5;
  const tailX = -len * 0.5;
  ctx.beginPath();
  ctx.moveTo(noseX, 0);
  ctx.bezierCurveTo(
    len * 0.28, -h * (0.95 + wiggle * 0.08),
    -len * 0.18, -h * 0.92,
    tailX, -h * 0.16,
  );
  ctx.lineTo(tailX, h * 0.16);
  ctx.bezierCurveTo(
    -len * 0.18, h * 0.92,
    len * 0.28, h * (0.9 - wiggle * 0.06),
    noseX, 0,
  );
  ctx.closePath();
}

function drawTail(ctx, len, h, profile, color, wiggle) {
  const tailX = -len * 0.5;
  const spread = h * (0.95 + Math.abs(wiggle) * 0.25);
  const sway = wiggle * h * 0.5;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(tailX + 2, 0);
  ctx.quadraticCurveTo(tailX - len * profile.tail * 0.55, -spread * 0.6 + sway,
    tailX - len * profile.tail, -spread + sway);
  ctx.quadraticCurveTo(tailX - len * profile.tail * 0.45, sway, tailX - len * profile.tail, spread + sway);
  ctx.quadraticCurveTo(tailX - len * profile.tail * 0.55, spread * 0.6 + sway, tailX + 2, 0);
  ctx.closePath();
  ctx.fill();
}

function drawFins(ctx, len, h, species, wiggle) {
  ctx.fillStyle = species.fin;
  // Dorsal fin — spiky species get a proper saw of spines.
  if (species.shape === "spiky") {
    ctx.beginPath();
    const spikes = 7;
    for (let i = 0; i <= spikes; i++) {
      const x = len * 0.3 - (i / spikes) * len * 0.62;
      const y = -h * 0.82 + Math.sin((i / spikes) * Math.PI) * -h * 0.1;
      if (i === 0) ctx.moveTo(x, y);
      else {
        ctx.lineTo(x + len * 0.035, y - h * 0.42);
        ctx.lineTo(x, y);
      }
    }
    ctx.lineTo(-len * 0.32, -h * 0.55);
    ctx.closePath();
    ctx.fill();
  } else if (species.shape !== "eel") {
    ctx.beginPath();
    ctx.moveTo(len * 0.22, -h * 0.78);
    ctx.quadraticCurveTo(-len * 0.05, -h * 1.5, -len * 0.3, -h * 0.72);
    ctx.quadraticCurveTo(-len * 0.02, -h * 0.95, len * 0.22, -h * 0.78);
    ctx.closePath();
    ctx.fill();
  }
  // Pectoral fin, paddling with the wiggle.
  ctx.save();
  ctx.translate(len * 0.14, h * 0.28);
  ctx.rotate(0.7 + wiggle * 0.45);
  ctx.beginPath();
  ctx.ellipse(0, h * 0.34, len * 0.07, h * 0.42, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawPattern(ctx, len, h, species, t) {
  ctx.save();
  bodyPath(ctx, len, h, SHAPE_PROFILES[species.shape], 0);
  ctx.clip();
  if (species.pattern === "stripes") {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 5; i++) {
      const x = len * 0.32 - i * len * 0.17;
      ctx.beginPath();
      ctx.moveTo(x, -h);
      ctx.quadraticCurveTo(x - len * 0.05, 0, x, h);
      ctx.lineTo(x - len * 0.055, h);
      ctx.quadraticCurveTo(x - len * 0.11, 0, x - len * 0.055, -h);
      ctx.closePath();
      ctx.fill();
    }
  } else if (species.pattern === "spots") {
    ctx.fillStyle = species.fin;
    ctx.globalAlpha = 0.6;
    const spots = [[0.3, -0.3], [0.12, 0.25], [-0.05, -0.42], [-0.2, 0.1], [-0.34, -0.25], [0.38, 0.3]];
    for (const [fx, fy] of spots) {
      ctx.beginPath();
      ctx.ellipse(fx * len, fy * h, len * 0.045, h * 0.16, 0.4, 0, TAU);
      ctx.fill();
    }
  } else if (species.pattern === "scales") {
    ctx.strokeStyle = species.fin;
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = Math.max(1, len * 0.012);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 7; col++) {
        const x = len * 0.36 - col * len * 0.12 + (row % 2) * len * 0.06;
        const y = -h * 0.55 + row * h * 0.36;
        ctx.beginPath();
        ctx.arc(x, y, len * 0.062, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    }
  } else if (species.pattern === "glow") {
    const grad = ctx.createLinearGradient(-len / 2, 0, len / 2, 0);
    grad.addColorStop(0, species.fin);
    grad.addColorStop(0.5, species.belly);
    grad.addColorStop(1, species.fin);
    ctx.globalAlpha = 0.5 + Math.sin(t * 3) * 0.14;
    ctx.fillStyle = grad;
    ctx.fillRect(-len / 2, -h * 0.28, len, h * 0.56);
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 6; i++) {
      const x = len * 0.36 - i * len * 0.14;
      ctx.beginPath();
      ctx.arc(x, Math.sin(t * 4 + i * 1.7) * h * 0.16, Math.max(1.4, len * 0.016), 0, TAU);
      ctx.fill();
    }
  } else if (species.pattern === "lantern") {
    const pulse = 0.75 + Math.sin(t * 2.6) * 0.25;
    const grad = ctx.createRadialGradient(len * 0.05, 0, 2, len * 0.05, 0, len * 0.42);
    grad.addColorStop(0, `rgba(255,220,140,${0.95 * pulse})`);
    grad.addColorStop(0.55, `rgba(255,170,70,${0.45 * pulse})`);
    grad.addColorStop(1, "rgba(255,150,50,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(-len / 2, -h, len, h * 2);
    ctx.strokeStyle = species.fin;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = Math.max(1, len * 0.014);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(len * 0.05 + i * len * 0.11, -h * 0.9);
      ctx.quadraticCurveTo(len * 0.05 + i * len * 0.15, 0, len * 0.05 + i * len * 0.11, h * 0.9);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

// The one painter. size = body length in px. Options: flip, wiggle (-1..1),
// silhouette (journal unknown), shiny, alpha, t (seconds, for glow pulse).
export function drawFish(ctx, x, y, size, species, opts = {}) {
  const profile = SHAPE_PROFILES[species.shape] || SHAPE_PROFILES.round;
  const len = size * profile.len;
  const h = size * profile.height;
  const wiggle = clamp(opts.wiggle || 0, -1, 1);
  const t = opts.t || 0;
  ctx.save();
  ctx.translate(x, y);
  if (opts.flip) ctx.scale(-1, 1);
  if (opts.angle) ctx.rotate(opts.angle);
  ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;

  if (species.glow && !opts.silhouette) {
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.85);
    halo.addColorStop(0, "rgba(255,214,130,0.34)");
    halo.addColorStop(1, "rgba(255,214,130,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, len * 0.85, 0, TAU);
    ctx.fill();
  }

  const body = opts.silhouette ? "#16283c" : species.body;
  const belly = opts.silhouette ? "#16283c" : species.belly;
  const fin = opts.silhouette ? "#101f30" : species.fin;
  const paintSpecies = { ...species, body, belly, fin };

  drawTail(ctx, len, h, profile, fin, wiggle);
  drawFins(ctx, len, h, paintSpecies, wiggle);

  const grad = ctx.createLinearGradient(0, -h, 0, h);
  grad.addColorStop(0, body);
  grad.addColorStop(0.62, body);
  grad.addColorStop(1, belly);
  bodyPath(ctx, len, h, profile, wiggle);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = "rgba(6,18,30,0.35)";
  ctx.lineWidth = Math.max(1, size * 0.014);
  ctx.stroke();

  if (!opts.silhouette) drawPattern(ctx, len, h, species, t);

  // Gill curve and eye — the details that make it read as a fish at a glance.
  ctx.strokeStyle = "rgba(6,18,30,0.4)";
  ctx.lineWidth = Math.max(1, size * 0.016);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, h * 0.62, -1.05, 1.05);
  ctx.stroke();
  if (!opts.silhouette) {
    const eyeX = len * 0.36;
    const eyeY = -h * 0.22;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, Math.max(2, size * 0.045), 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#0a1622";
    ctx.beginPath();
    ctx.arc(eyeX + size * 0.012, eyeY, Math.max(1.2, size * 0.026), 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.9)";
    ctx.beginPath();
    ctx.arc(eyeX + size * 0.026, eyeY - size * 0.016, Math.max(0.8, size * 0.011), 0, TAU);
    ctx.fill();
    // Mouth, slightly open when fighting.
    ctx.strokeStyle = "rgba(6,18,30,0.55)";
    ctx.beginPath();
    ctx.arc(len * 0.485, h * 0.08, size * (opts.mouthOpen ? 0.05 : 0.028), 0.4, 2.4);
    ctx.stroke();
  }

  if (opts.shiny && !opts.silhouette) {
    ctx.fillStyle = "rgba(255,240,170,0.95)";
    for (let i = 0; i < 5; i++) {
      const sx = Math.sin(t * 5 + i * 2.4) * len * 0.4;
      const sy = Math.cos(t * 4.2 + i * 1.9) * h * 0.85;
      drawSparkle(ctx, sx, sy, size * 0.07 * (0.7 + 0.3 * Math.sin(t * 7 + i)));
    }
  }
  ctx.restore();
}

export function drawSparkle(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.18, -r * 0.18, r, 0);
  ctx.quadraticCurveTo(r * 0.18, r * 0.18, 0, r);
  ctx.quadraticCurveTo(-r * 0.18, r * 0.18, -r, 0);
  ctx.quadraticCurveTo(-r * 0.18, -r * 0.18, 0, -r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// A small leaping silhouette for ambient water life.
export function drawAmbientFish(ctx, x, y, size, flip, alpha) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#0d2c44";
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 0);
  ctx.quadraticCurveTo(0, -size * 0.24, -size * 0.42, 0);
  ctx.quadraticCurveTo(0, size * 0.24, size * 0.5, 0);
  ctx.moveTo(-size * 0.42, 0);
  ctx.lineTo(-size * 0.66, -size * 0.2);
  ctx.lineTo(-size * 0.66, size * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
