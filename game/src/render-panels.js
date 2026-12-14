// render-panels.js — every interface surface of Moonwater Atlas: HUD, title,
// travel map, shop, journal/atlas, quest promises, help, pause, catch card
// and the day ledger. Panels register their buttons into state.buttons so the
// game can route clicks without the renderer owning any rules.

import {
  LOCATIONS, LOCATION_BY_ID, BAITS, BAIT_BY_ID, GEAR, NPCS, QUEST_BY_ID,
  WEATHERS, HELP_LINES, FESTIVAL, TOURNAMENT,
} from "./data-world.js";
import { SPECIES, RARITY, speciesAtLocation, rarityStars } from "./data-species.js";
import { clamp, formatClock, seasonForDay, timeBand, creelValue, creelWeight, gradeFor, legendaryHint } from "./fishing-logic.js";
import { W, H, roundRectPath } from "./render-scene.js";
import { drawFish, drawSparkle } from "./render-fish.js";

const INK = "#eef6ff";
const DIM = "#b9d2e8";
const GOLD = "#ffc95e";
const PANEL = "rgba(8,24,42,0.92)";
const PANEL_EDGE = "rgba(255,201,94,0.55)";

export function text(ctx, str, x, y, size, color = INK, align = "left", weight = 600) {
  ctx.save();
  ctx.font = `${weight} ${size}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

export function panel(ctx, x, y, w, h, title = null) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 10;
  roundRectPath(ctx, x, y, w, h, 20);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.shadowColor = "transparent";
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.stroke();
  roundRectPath(ctx, x + 7, y + 7, w - 14, h - 14, 15);
  ctx.strokeStyle = "rgba(160,205,240,0.22)";
  ctx.lineWidth = 1.2;
  ctx.stroke();
  if (title) {
    text(ctx, title, x + w / 2, y + 34, 30, GOLD, "center", 700);
    ctx.strokeStyle = "rgba(255,201,94,0.4)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x + 60, y + 56);
    ctx.lineTo(x + w - 60, y + 56);
    ctx.stroke();
  }
  ctx.restore();
}

export function button(ctx, state, x, y, w, h, label, action, data = null, opts = {}) {
  const hover = state.mouse.x >= x && state.mouse.x <= x + w &&
    state.mouse.y >= y && state.mouse.y <= y + h;
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 12);
  ctx.fillStyle = opts.disabled ? "rgba(70,88,108,0.55)"
    : opts.primary ? (hover ? "#ffda8a" : GOLD)
    : hover ? "rgba(64,116,160,0.95)" : "rgba(28,58,88,0.92)";
  ctx.fill();
  ctx.strokeStyle = opts.primary ? "#a8741c" : "rgba(170,214,248,0.5)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 19,
    opts.disabled ? "#93a9bd" : opts.primary ? "#3a2a08" : INK, "center", 700);
  ctx.restore();
  if (!opts.disabled) state.buttons.push({ x, y, w, h, action, data });
  return hover;
}

function chip(ctx, x, y, label, value, color = INK) {
  ctx.save();
  roundRectPath(ctx, x, y, 150, 40, 11);
  ctx.fillStyle = "rgba(7,22,40,0.72)";
  ctx.fill();
  ctx.strokeStyle = "rgba(160,205,240,0.35)";
  ctx.stroke();
  text(ctx, label, x + 12, y + 20, 13, DIM, "left", 600);
  text(ctx, value, x + 138, y + 20, 18, color, "right", 700);
  ctx.restore();
}

export function drawHUD(ctx, state, t) {
  const loc = LOCATION_BY_ID[state.loc];
  const season = seasonForDay(state.day);
  const weather = WEATHERS[state.weather];
  ctx.save();
  // Top bar.
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "rgba(5,17,32,0.88)");
  grad.addColorStop(1, "rgba(5,17,32,0.62)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = "rgba(255,201,94,0.5)";
  ctx.fillRect(0, 63, W, 1.6);

  text(ctx, "🪙", 34, 32, 24, GOLD, "center");
  text(ctx, `${state.coins}`, 58, 32, 26, GOLD, "left", 700);
  text(ctx, "coins", 58 + String(state.coins).length * 16 + 8, 35, 15, DIM, "left");

  text(ctx, loc.name, W / 2, 24, 25, INK, "center", 700);
  text(ctx, `${season.name} · Day ${state.day} · ${formatClock(state.clock)} (${timeBand(state.clock)}) · ${weather.icon} ${weather.name}`,
    W / 2, 49, 16, DIM, "center");

  const grade = gradeFor(state.earnedTotal);
  text(ctx, `Festival day ${FESTIVAL.day} · earned ${state.earnedTotal} · grade ${grade.grade}`,
    W - 28, 24, 17, INK, "right", 700);
  text(ctx, `creel ${state.creel.length} fish · ${creelWeight(state.creel)} kg · ${creelValue(state.creel)} coins`,
    W - 28, 49, 16, DIM, "right");

  // Quest tracker, top-left under the bar.
  const quest = QUEST_BY_ID[state.questId];
  if (quest && state.screen === "play") {
    roundRectPath(ctx, 18, 76, 330, 62, 13);
    ctx.fillStyle = "rgba(7,22,40,0.68)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,201,94,0.4)";
    ctx.stroke();
    text(ctx, `✦ ${quest.title}`, 34, 96, 17, GOLD, "left", 700);
    text(ctx, `${Math.min(state.questShown, quest.count)} / ${quest.count} · reward ${quest.reward}c`,
      34, 120, 15, DIM, "left");
  }

  // Tournament clock.
  if (state.tournament.active) {
    const secs = Math.max(0, Math.ceil(state.tournament.timeLeft));
    roundRectPath(ctx, W / 2 - 190, 76, 380, 58, 14);
    ctx.fillStyle = "rgba(58,32,8,0.85)";
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, `🏆 ${TOURNAMENT.name} · ${secs}s · your creel ${state.tournament.kg.toFixed(2)} kg`,
      W / 2, 105, 19, "#ffe9a8", "center", 700);
  }

  // Bottom hint bar: context prompt + the keys that matter right now.
  const gradB = ctx.createLinearGradient(0, H - 54, 0, H);
  gradB.addColorStop(0, "rgba(5,17,32,0.55)");
  gradB.addColorStop(1, "rgba(5,17,32,0.9)");
  ctx.fillStyle = gradB;
  ctx.fillRect(0, H - 54, W, 54);
  text(ctx, state.prompt, W / 2 + 60, H - 27, 19, "#ffe9a8", "center", 700);
  text(ctx, "T travel · S shop · J journal · K quests",
    24, H - 27, 14.5, DIM, "left");
  text(ctx, `${BAIT_BY_ID[state.bait].name} ×${state.bait === "lure" ? "∞" : state.baitStock[state.bait]} · ${state.depth} water`,
    W - 24, H - 27, 15, DIM, "right", 700);

  // Message toast.
  if (state.message && state.messageTimer > 0) {
    const alpha = clamp(state.messageTimer, 0, 1);
    ctx.globalAlpha = alpha;
    ctx.font = "700 21px Georgia, serif";
    const w = ctx.measureText(state.message).width + 52;
    roundRectPath(ctx, W / 2 - w / 2, 148, w, 44, 13);
    ctx.fillStyle = "rgba(7,22,40,0.85)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,201,94,0.55)";
    ctx.stroke();
    text(ctx, state.message, W / 2, 171, 21, INK, "center", 700);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawPowerMeter(ctx, state) {
  if (state.phase !== "charge") return;
  const x = W / 2 - 170;
  const y = H - 118;
  ctx.save();
  panel(ctx, x - 18, y - 40, 376, 82);
  text(ctx, "CAST POWER", W / 2, y - 18, 15, DIM, "center", 700);
  roundRectPath(ctx, x, y, 340, 22, 11);
  ctx.fillStyle = "rgba(20,44,70,0.95)";
  ctx.fill();
  const grad = ctx.createLinearGradient(x, 0, x + 340, 0);
  grad.addColorStop(0, "#5fd68a");
  grad.addColorStop(0.65, "#ffc95e");
  grad.addColorStop(1, "#ff7a5c");
  roundRectPath(ctx, x + 3, y + 3, 334 * clamp(state.power, 0, 1), 16, 8);
  ctx.fillStyle = grad;
  ctx.fill();
  // Sweet-spot marker for the deep shelf.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x + 340 * 0.78, y - 4, 3, 30);
  text(ctx, "deep shelf", x + 340 * 0.78, y + 34, 12.5, DIM, "center");
  ctx.restore();
}

const PHASE_PROMPTS = {
  calm: ["CALM — reel freely!", "#7fe0a8"],
  surge: ["SURGE — release SPACE, let it run!", "#ff8a6b"],
  dive: ["DIVE — steady pressure, don't yank!", "#6fc3ff"],
  zigzag: ["ZIGZAG — steer against the arrow!", "#d59bff"],
  stubborn: ["STUBBORN — short pumps, watch the red!", "#ffc95e"],
};

export function drawFightMeter(ctx, state, t) {
  if (state.phase !== "fight" || !state.fight) return;
  const f = state.fight;
  const x = W / 2 - 260;
  const y = 196;
  ctx.save();
  panel(ctx, x - 22, y - 52, 564, 152);
  const [label, color] = PHASE_PROMPTS[f.phase] || PHASE_PROMPTS.calm;
  const pulse = f.phase === "surge" ? 1 + Math.sin(t * 10) * 0.05 : 1;
  text(ctx, `${f.shiny ? "✨ " : ""}${f.species.name} · ${f.kg.toFixed(2)} kg`,
    W / 2, y - 28, 23, INK, "center", 700);
  text(ctx, f.phase === "zigzag"
    ? `${label}  ${f.steerNeed < 0 ? "fish darts ◀ — press D ▶" : "fish darts ▶ — press A ◀"}`
    : label, W / 2, y + 2, 19 * pulse, color, "center", 700);

  // Tension bar with the green working zone marked.
  const bx = x;
  const bw = 520;
  roundRectPath(ctx, bx, y + 22, bw, 20, 10);
  ctx.fillStyle = "rgba(20,44,70,0.95)";
  ctx.fill();
  ctx.fillStyle = "rgba(95,214,138,0.35)";
  ctx.fillRect(bx + bw * 0.42, y + 22, bw * (0.86 - 0.42), 20);
  const tension = clamp(f.tension, 0, 1);
  const tGrad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  tGrad.addColorStop(0, "#6fc3ff");
  tGrad.addColorStop(0.55, "#5fd68a");
  tGrad.addColorStop(0.82, "#ffc95e");
  tGrad.addColorStop(1, "#ff5c4a");
  roundRectPath(ctx, bx + 3, y + 25, (bw - 6) * tension, 14, 7);
  ctx.fillStyle = tGrad;
  ctx.fill();
  text(ctx, "LINE TENSION", bx, y + 58, 13, DIM, "left", 700);
  text(ctx, f.tension > 0.92 ? "⚠ ABOUT TO SNAP!" : f.tension < 0.1 ? "⚠ TOO SLACK — it will shake free!" : "green zone drains its stamina",
    bx + bw, y + 58, 14, f.tension > 0.92 || f.tension < 0.1 ? "#ff8a6b" : DIM, "right", 700);

  // Distance + stamina mini-bars.
  const distFrac = 1 - clamp(f.distance / f.maxDistance, 0, 1);
  text(ctx, "distance", bx, y + 78, 13, DIM, "left");
  roundRectPath(ctx, bx + 78, y + 71, 180, 11, 6);
  ctx.fillStyle = "rgba(20,44,70,0.95)";
  ctx.fill();
  roundRectPath(ctx, bx + 78, y + 71, 180 * distFrac, 11, 6);
  ctx.fillStyle = "#6fc3ff";
  ctx.fill();
  text(ctx, "stamina", bx + 292, y + 78, 13, DIM, "left");
  roundRectPath(ctx, bx + 364, y + 71, 156, 11, 6);
  ctx.fillStyle = "rgba(20,44,70,0.95)";
  ctx.fill();
  roundRectPath(ctx, bx + 364, y + 71, 156 * f.stamina, 11, 6);
  ctx.fillStyle = f.stamina < 0.3 ? "#ff8a6b" : "#5fd68a";
  ctx.fill();
  ctx.restore();
}

export function drawBiteCue(ctx, state, t) {
  if (!state.bobber) return;
  const b = state.bobber;
  ctx.save();
  if (state.phase === "bite") {
    const bounce = Math.abs(Math.sin(t * 14)) * 10;
    text(ctx, "!", b.x, b.y - 64 - bounce, 64, "#ffdf6b", "center", 700);
    ctx.strokeStyle = "rgba(255,223,107,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + 10, 44 + Math.sin(t * 12) * 8, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, "HOOK! SPACE!", b.x, b.y - 108 - bounce, 22, "#ffffff", "center", 700);
  } else if (state.phase === "wait" && state.nibbleFlash > 0) {
    text(ctx, "…nibble…", b.x, b.y - 84, 19, "rgba(220,240,255,0.95)", "center", 700);
  }
  ctx.restore();
}

export function drawTutorial(ctx, state) {
  if (state.tutorialStep >= 8 || state.screen !== "play") return;
  const step = state.tutorialText;
  if (!step) return;
  ctx.save();
  roundRectPath(ctx, W - 392, 76, 374, 66, 14);
  ctx.fillStyle = "rgba(7,22,40,0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(127,224,168,0.55)";
  ctx.stroke();
  text(ctx, `Tutorial ${state.tutorialStep + 1}/8`, W - 374, 96, 14, "#7fe0a8", "left", 700);
  // Wrap by hand at ~38 chars.
  const words = step.split(" ");
  let line = "";
  let ly = 118;
  for (const word of words) {
    if ((line + " " + word).trim().length > 40) {
      text(ctx, line.trim(), W - 374, ly, 15.5, INK, "left");
      line = word;
      ly += 19;
    } else line += " " + word;
  }
  if (line.trim()) text(ctx, line.trim(), W - 374, ly, 15.5, INK, "left");
  ctx.restore();
}

export function drawTitle(ctx, state, t) {
  ctx.save();
  const shade = ctx.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, "rgba(5,15,30,0.42)");
  shade.addColorStop(0.55, "rgba(5,15,30,0.1)");
  shade.addColorStop(1, "rgba(5,15,30,0.55)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, W, H);

  // Decorative fish gliding behind the title.
  const titleFish = [SPECIES[5], SPECIES[20], SPECIES[34], SPECIES[47]];
  titleFish.forEach((s, i) => {
    const fx = ((t * (26 + i * 7) + i * 340) % (W + 320)) - 160;
    const fy = 512 + i * 42 + Math.sin(t * 1.4 + i * 2) * 9;
    drawFish(ctx, fx, fy, 74 - i * 6, s, {
      wiggle: Math.sin(t * 5 + i * 2) * 0.7, t, alpha: 0.92,
    });
  });

  text(ctx, "✦  M O O N W A T E R  ✦", W / 2, 96, 27, "#ffe9a8", "center", 700);
  ctx.save();
  ctx.font = "700 92px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Moonwater Atlas", W / 2, 168);
  ctx.restore();
  text(ctx, "Four waters · 48 species · one festival in seven days", W / 2, 226, 25, "#ffe9a8", "center", 700);
  text(ctx, "Read the sky, pick your depth and bait, hook the plunge — then out-think the fish.",
    W / 2, 262, 19, INK, "center");

  const features = [
    "🌊 4 waters to unlock", "🐟 48 species + shiny + legends",
    "🌦 day · night · seasons · storms", "🎣 fake bites & perfect hooks",
    "💪 surge / dive / zigzag fights", "🏆 the Lantern Cup tournament",
    "📖 journal atlas & day ledger", "🛶 rods, reels & boats to earn",
  ];
  features.forEach((f, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 244 + col * 228;
    const y = 322 + row * 44;
    roundRectPath(ctx, x - 106, y - 19, 212, 38, 11);
    ctx.fillStyle = "rgba(7,22,40,0.66)";
    ctx.fill();
    ctx.strokeStyle = "rgba(160,205,240,0.35)";
    ctx.stroke();
    text(ctx, f, x, y + 1, 15.5, INK, "center", 600);
  });

  button(ctx, state, W / 2 - 150, 440, 300, 62, "▶  Start fishing", "start", null, { primary: true, size: 25 });
  button(ctx, state, W / 2 - 150, 516, 144, 48, "How to play", "help", null, { size: 18 });
  button(ctx, state, W / 2 + 6, 516, 144, 48, state.muted ? "🔇 Sound off" : "🔊 Sound on", "mute", null, { size: 18 });
  text(ctx, "Keyboard + mouse + touch · fully offline · every sound synthesized live",
    W / 2, 600, 16, DIM, "center");
  text(ctx, "Earn 2,600 coins by the day-7 festival for grade S — the atlas keeps your best fish forever.",
    W / 2, 628, 16, DIM, "center");
  ctx.restore();
}

export function drawTravel(ctx, state, t) {
  ctx.save();
  ctx.fillStyle = "rgba(4,12,24,0.55)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 70, 66, W - 140, H - 132, "⛵  Travel — Four Waters");
  text(ctx, `Your boat: ${GEAR.boat.tiers[state.gear.boat].name} · coins ${state.coins} · travel is free back to Lantern Lake`,
    W / 2, 140, 17, DIM, "center");
  LOCATIONS.forEach((loc, i) => {
    const x = 104 + i * 276;
    const y = 168;
    const w = 252;
    const h = 372;
    const unlocked = state.gear.boat >= loc.boatNeeded;
    const here = state.loc === loc.id;
    roundRectPath(ctx, x, y, w, h, 16);
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, loc.palette.hillFar);
    grad.addColorStop(0.45, loc.palette.waterTop);
    grad.addColorStop(1, loc.palette.waterDeep);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = here ? GOLD : "rgba(200,228,250,0.45)";
    ctx.lineWidth = here ? 3.4 : 1.6;
    ctx.stroke();
    // Preview fish of this water.
    const preview = speciesAtLocation(loc.id).filter((s) => s.rarity === "epic" || s.rarity === "rare");
    preview.slice(0, 2).forEach((s, j) => {
      drawFish(ctx, x + w / 2 + (j ? 34 : -30), y + 128 + j * 62, 76 - j * 14, s, {
        flip: j === 1, wiggle: Math.sin(t * 4 + j * 2 + i) * 0.6, t,
        silhouette: !unlocked,
      });
    });
    text(ctx, loc.name, x + w / 2, y + 36, 22, "#ffffff", "center", 700);
    text(ctx, loc.sub, x + w / 2, y + 62, 13.5, "#dceef8", "center");
    // Wrap blurb.
    const words = loc.blurb.split(" ");
    let line = "";
    let ly = y + 238;
    for (const word of words) {
      if ((line + " " + word).length > 30) {
        text(ctx, line.trim(), x + w / 2, ly, 14.5, INK, "center");
        line = word;
        ly += 20;
      } else line += " " + word;
    }
    if (line.trim()) text(ctx, line.trim(), x + w / 2, ly, 14.5, INK, "center");
    const found = speciesAtLocation(loc.id).filter((s) => state.journal[s.id]).length;
    text(ctx, `species found ${found} / 12`, x + w / 2, y + 316, 15, "#ffe9a8", "center", 700);
    if (here) {
      button(ctx, state, x + 26, y + h - 52, w - 52, 42, "● You are here", "closePanel", null, { size: 17 });
    } else if (unlocked) {
      button(ctx, state, x + 26, y + h - 52, w - 52, 42,
        loc.travelFee ? `Sail there · ${loc.travelFee}c` : "Sail there · free",
        "travel", loc.id, { primary: true, size: 17 });
    } else {
      button(ctx, state, x + 26, y + h - 52, w - 52, 42,
        `🔒 Needs ${GEAR.boat.tiers[loc.boatNeeded].name}`, "locked", loc.id,
        { disabled: true, size: 15.5 });
    }
  });
  button(ctx, state, W / 2 - 90, H - 118, 180, 44, "Back  (Esc)", "closePanel", null, { size: 18 });
  ctx.restore();
}

export function drawShop(ctx, state, t) {
  ctx.save();
  ctx.fillStyle = "rgba(4,12,24,0.55)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 56, 52, W - 112, H - 104, "🏮  Lantern Market — Shop & Ledger");
  text(ctx, `coins ${state.coins} · earned this festival run ${state.earnedTotal} · grade so far ${gradeFor(state.earnedTotal).grade}`,
    W / 2, 126, 17, DIM, "center");

  // Left: sell the creel, itemised — what the day was worth.
  const lx = 92;
  text(ctx, "Your creel", lx, 162, 21, GOLD, "left", 700);
  if (state.creel.length === 0) {
    text(ctx, "Empty. The fish are still out there,", lx, 196, 16, DIM, "left");
    text(ctx, "being smug about it.", lx, 220, 16, DIM, "left");
  } else {
    state.creel.slice(-8).forEach((c, i) => {
      const y = 194 + i * 40;
      drawFish(ctx, lx + 34, y, 46, c.species, { wiggle: Math.sin(t * 4 + i) * 0.4, t, shiny: c.shiny });
      text(ctx, `${c.shiny ? "✨" : ""}${c.species.name}`, lx + 76, y - 8, 16.5, INK, "left", 700);
      text(ctx, `${c.kg.toFixed(2)} kg · ${RARITY[c.species.rarity].label}`, lx + 76, y + 13, 13.5, DIM, "left");
      text(ctx, `${c.value}c`, lx + 330, y, 18, GOLD, "right", 700);
    });
    if (state.creel.length > 8) {
      text(ctx, `…and ${state.creel.length - 8} more`, lx + 76, 194 + 8 * 40, 14, DIM, "left");
    }
  }
  text(ctx, `Total ${creelWeight(state.creel)} kg`, lx, 540, 17, DIM, "left", 700);
  text(ctx, `${creelValue(state.creel)} coins`, lx + 330, 540, 20, GOLD, "right", 700);
  button(ctx, state, lx, 562, 330, 50,
    state.creel.length ? `Sell whole creel · +${creelValue(state.creel)}c` : "Sell whole creel",
    "sellCreel", null, { primary: state.creel.length > 0, disabled: !state.creel.length, size: 19 });

  // Right: bait shelf.
  const rx = 486;
  text(ctx, "Bait (keys 1–6)", rx, 162, 21, GOLD, "left", 700);
  BAITS.forEach((bait, i) => {
    const y = 190 + i * 52;
    const owned = bait.id === "lure" ? state.ownsLure : state.baitStock[bait.id];
    const selected = state.bait === bait.id;
    roundRectPath(ctx, rx, y - 22, 330, 46, 11);
    ctx.fillStyle = selected ? "rgba(255,201,94,0.18)" : "rgba(24,52,80,0.65)";
    ctx.fill();
    ctx.strokeStyle = selected ? GOLD : "rgba(160,205,240,0.3)";
    ctx.stroke();
    text(ctx, `${i + 1}. ${bait.name}`, rx + 14, y - 6, 16.5, INK, "left", 700);
    text(ctx, bait.note, rx + 14, y + 13, 12.5, DIM, "left");
    text(ctx, bait.id === "lure" ? (owned ? "owned ∞" : `${bait.price}c`) : `×${owned} · ${bait.price}c`,
      rx + 316, y - 6, 15, GOLD, "right", 700);
    state.buttons.push({ x: rx, y: y - 22, w: 238, h: 46, action: "selectBait", data: bait.id });
    button(ctx, state, rx + 242, y - 17, 80, 36, "Buy", "buyBait", bait.id, { size: 16 });
  });

  // Far right: gear ladder.
  const gx = 852;
  text(ctx, "Gear ladder", gx, 162, 21, GOLD, "left", 700);
  let gy = 190;
  for (const kind of ["rod", "reel", "boat"]) {
    const tier = state.gear[kind];
    const current = GEAR[kind].tiers[tier];
    const next = GEAR[kind].tiers[tier + 1];
    roundRectPath(ctx, gx, gy - 24, 336, 104, 13);
    ctx.fillStyle = "rgba(24,52,80,0.65)";
    ctx.fill();
    ctx.strokeStyle = "rgba(160,205,240,0.3)";
    ctx.stroke();
    text(ctx, `${GEAR[kind].label} · tier ${tier}`, gx + 16, gy - 6, 14, DIM, "left", 700);
    text(ctx, current.name, gx + 16, gy + 18, 19, INK, "left", 700);
    // Tier pips.
    GEAR[kind].tiers.forEach((_, i) => {
      ctx.fillStyle = i <= tier ? GOLD : "rgba(140,170,200,0.35)";
      ctx.beginPath();
      ctx.arc(gx + 22 + i * 20, gy + 44, 6, 0, Math.PI * 2);
      ctx.fill();
    });
    if (next) {
      text(ctx, `Next: ${next.name}`, gx + 16, gy + 66, 15, "#ffe9a8", "left", 700);
      button(ctx, state, gx + 216, gy + 44, 104, 40, `${next.price}c`, "buyGear", kind,
        { primary: state.coins >= next.price, disabled: state.coins < next.price, size: 17 });
    } else {
      text(ctx, "Top of the ladder ✦", gx + 16, gy + 66, 15, "#7fe0a8", "left", 700);
    }
    gy += 122;
  }
  text(ctx, nextGearHint(state), gx, gy + 6, 14, DIM, "left");
  button(ctx, state, W / 2 - 90, H - 118, 180, 44, "Back  (Esc)", "closePanel", null, { size: 18 });
  ctx.restore();
}

function nextGearHint(state) {
  if (state.gear.boat < 1) return "A Reed Skiff opens the estuary…";
  if (state.gear.boat < 2) return "A Pine Canoe opens the tarn…";
  if (state.gear.boat < 3) return "A Sloop opens Saltpier Deep…";
  return "Every water is open to you now.";
}

export function drawJournal(ctx, state, t) {
  ctx.save();
  ctx.fillStyle = "rgba(4,12,24,0.55)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 56, 52, W - 112, H - 104, "📖  Moonwater Atlas — Journal & Day Ledger");
  const foundTotal = Object.keys(state.journal).length;
  text(ctx, `species discovered ${foundTotal} / 48 · fish caught ${state.stats.caught} · perfect hooks ${state.stats.perfects} · best ${state.stats.bestKg.toFixed(2)} kg`,
    W / 2, 126, 17, DIM, "center");

  // Location tabs.
  LOCATIONS.forEach((loc, i) => {
    const x = 96 + i * 216;
    const active = state.journalLoc === loc.id;
    button(ctx, state, x, 146, 204, 42, loc.name, "journalLoc", loc.id,
      { primary: active, size: 16.5 });
  });

  // Species grid for the chosen water: silhouettes until discovered.
  const species = speciesAtLocation(state.journalLoc);
  species.forEach((s, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = 96 + col * 216;
    const y = 204 + row * 126;
    const entry = state.journal[s.id];
    roundRectPath(ctx, x, y, 204, 114, 14);
    ctx.fillStyle = entry ? "rgba(28,64,96,0.85)" : "rgba(16,34,56,0.85)";
    ctx.fill();
    ctx.strokeStyle = entry ? RARITY[s.rarity].color : "rgba(140,170,200,0.3)";
    ctx.lineWidth = entry && s.rarity === "legendary" ? 2.6 : 1.4;
    ctx.stroke();
    drawFish(ctx, x + 102, y + 40, 78, s, {
      wiggle: Math.sin(t * 3.4 + i * 1.3) * 0.55, t,
      silhouette: !entry, shiny: entry && entry.shiny > 0,
    });
    if (entry) {
      text(ctx, `${entry.shiny ? "✨" : ""}${s.name}`, x + 102, y + 76, 15.5, INK, "center", 700);
      text(ctx, `${rarityStars(s.rarity)} · ×${entry.count} · best ${entry.best.toFixed(2)}kg`,
        x + 102, y + 96, 13, RARITY[s.rarity].color, "center", 700);
    } else {
      text(ctx, "？？？", x + 102, y + 76, 16, DIM, "center", 700);
      text(ctx, `${rarityStars(s.rarity)} · ${s.depth} · ${s.times.join("/")}`,
        x + 102, y + 96, 12.5, DIM, "center");
    }
  });

  // Right ledger column: what the day — and the run — was worth.
  const lx = 984;
  roundRectPath(ctx, lx, 204, 204, 366, 14);
  ctx.fillStyle = "rgba(24,52,80,0.7)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,201,94,0.45)";
  ctx.stroke();
  text(ctx, "Day ledger", lx + 102, 232, 19, GOLD, "center", 700);
  const rows = [
    ["Day", `${state.day} · ${seasonForDay(state.day).name}`],
    ["Coins in purse", `${state.coins}`],
    ["Earned (run)", `${state.earnedTotal}`],
    ["Creel value", `${creelValue(state.creel)}c`],
    ["Creel weight", `${creelWeight(state.creel)} kg`],
    ["Festival grade", gradeFor(state.earnedTotal).grade],
    ["Casts / hooks", `${state.stats.casts} / ${state.stats.hooks}`],
    ["Escaped / snapped", `${state.stats.escapes} / ${state.stats.snaps}`],
    ["Tournaments", `${state.stats.tournaments}`],
    ["Rod / reel / boat", `${state.gear.rod} / ${state.gear.reel} / ${state.gear.boat}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 264 + i * 27;
    text(ctx, label, lx + 16, y, 14, DIM, "left");
    text(ctx, value, lx + 188, y, 15, INK, "right", 700);
  });
  const legend = species.find((s) => s.rarity === "legendary");
  if (legend) {
    text(ctx, "Legend of this water:", lx + 102, 532, 13.5, GOLD, "center", 700);
    text(ctx, state.journal[legend.id] ? legend.name : "still a rumour…",
      lx + 102, 553, 14, INK, "center", 700);
  }
  button(ctx, state, W / 2 - 90, H - 118, 180, 44, "Back  (Esc)", "closePanel", null, { size: 18 });
  ctx.restore();
}

export function drawQuests(ctx, state, t) {
  ctx.save();
  ctx.fillStyle = "rgba(4,12,24,0.55)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 120, 66, W - 240, H - 132, "✦  Promises — Quests of the Four Waters");
  const quest = QUEST_BY_ID[state.questId];
  // The four people, with the active quest-giver lit.
  NPCS.forEach((npc, i) => {
    const x = 170 + i * 248;
    const y = 168;
    const active = quest && quest.npc === npc.id;
    roundRectPath(ctx, x - 112, y - 44, 224, 108, 15);
    ctx.fillStyle = active ? "rgba(64,48,16,0.9)" : "rgba(24,52,80,0.7)";
    ctx.fill();
    ctx.strokeStyle = active ? GOLD : "rgba(160,205,240,0.3)";
    ctx.lineWidth = active ? 2.6 : 1.4;
    ctx.stroke();
    // Portrait: hat, face, scarf in their colour.
    ctx.fillStyle = "#f0c49a";
    ctx.beginPath();
    ctx.arc(x, y - 12, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = npc.color;
    ctx.beginPath();
    ctx.ellipse(x, y - 26, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y - 34, 17, 11, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 16, y + 4, 32, 9);
    text(ctx, npc.name, x, y + 30, 15.5, INK, "center", 700);
    text(ctx, LOCATION_BY_ID[npc.home].name, x, y + 50, 13, DIM, "center");
  });

  if (state.questChoice) {
    const done = QUEST_BY_ID[state.questChoice];
    text(ctx, `✔ “${done.title}” complete — reward paid!`, W / 2, 292, 26, "#7fe0a8", "center", 700);
    text(ctx, done.choice, W / 2, 334, 21, INK, "center");
    button(ctx, state, W / 2 - 330, 386, 310, 64, done.a.label, "questChoice", "a", { primary: true, size: 20 });
    button(ctx, state, W / 2 + 20, 386, 310, 64, done.b.label, "questChoice", "b", { size: 20 });
    text(ctx, "Your choice writes the next promise — and its reward.", W / 2, 492, 16, DIM, "center");
  } else if (quest) {
    const npc = NPCS.find((n) => n.id === quest.npc);
    text(ctx, `“${npc.line}”`, W / 2, 282, 19, "#ffe9a8", "center");
    text(ctx, quest.title, W / 2, 332, 34, GOLD, "center", 700);
    text(ctx, quest.text, W / 2, 376, 20, INK, "center");
    const shown = Math.min(state.questShown, quest.count);
    // Progress bar.
    const bx = W / 2 - 260;
    roundRectPath(ctx, bx, 404, 520, 24, 12);
    ctx.fillStyle = "rgba(20,44,70,0.95)";
    ctx.fill();
    roundRectPath(ctx, bx + 3, 407, 514 * clamp(shown / quest.count, 0, 1), 18, 9);
    ctx.fillStyle = "#5fd68a";
    ctx.fill();
    text(ctx, `${shown} / ${quest.count}`, W / 2, 416, 16, "#08182c", "center", 700);
    text(ctx, `Reward ${quest.reward} coins · then ${quest.choice.toLowerCase()}`,
      W / 2, 462, 17, DIM, "center");
    const doneCount = state.completedQuests.length;
    text(ctx, `Promises kept so far: ${doneCount} · the chain branches — no two atlases alike`,
      W / 2, 500, 15.5, DIM, "center");
  } else {
    text(ctx, "Every promise is kept. The atlas is yours — keep fishing, legend.",
      W / 2, 360, 24, "#7fe0a8", "center", 700);
  }
  button(ctx, state, W / 2 - 90, H - 118, 180, 44, "Back  (Esc)", "closePanel", null, { size: 18 });
  ctx.restore();
}

export function drawHelp(ctx, state) {
  ctx.save();
  ctx.fillStyle = "rgba(4,12,24,0.6)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 150, 56, W - 300, H - 112, "How to fish the Moonwater");
  HELP_LINES.forEach(([key, desc], i) => {
    const col = i < 8 ? 0 : 1;
    const row = i % 8;
    const x = 206 + col * 452;
    const y = 152 + row * 52;
    roundRectPath(ctx, x, y - 21, 424, 44, 11);
    ctx.fillStyle = "rgba(24,52,80,0.6)";
    ctx.fill();
    text(ctx, key, x + 16, y, 16.5, GOLD, "left", 700);
    text(ctx, desc, x + 408, y, 14.5, INK, "right");
  });
  text(ctx, "Small bobber dips are nibbles — hook only the plunge. Perfect hooks, shiny fish and legends pay for boats.",
    W / 2, 588, 16.5, "#ffe9a8", "center", 700);
  button(ctx, state, W / 2 - 90, H - 118, 180, 44, "Back  (Esc)", "closePanel", null, { size: 18 });
  ctx.restore();
}

export function drawPause(ctx, state) {
  ctx.save();
  ctx.fillStyle = "rgba(4,12,24,0.62)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 230, 170, 460, 380, "Paused");
  text(ctx, "The water waits. It is good at that.", W / 2, 262, 18, DIM, "center");
  button(ctx, state, W / 2 - 150, 300, 300, 56, "▶ Resume", "resume", null, { primary: true, size: 21 });
  button(ctx, state, W / 2 - 150, 370, 300, 52, state.muted ? "🔇 Sound off" : "🔊 Sound on", "mute", null, { size: 19 });
  button(ctx, state, W / 2 - 150, 436, 300, 52, "How to play", "help", null, { size: 19 });
  ctx.restore();
}

export function drawCatchCard(ctx, state, t) {
  const c = state.catchCard;
  if (!c) return;
  const s = c.species;
  ctx.save();
  ctx.fillStyle = "rgba(4,12,24,0.45)";
  ctx.fillRect(0, 0, W, H);
  const w = 560;
  const h = 408;
  const x = W / 2 - w / 2;
  const y = 132;
  panel(ctx, x, y, w, h);
  const banner = c.shiny ? "✨ SHINY CATCH! ✨"
    : s.rarity === "legendary" ? "👑 LEGENDARY CATCH!"
    : c.perfect ? "🎯 PERFECT HOOK!" : "Caught!";
  text(ctx, banner, W / 2, y + 44, 30, c.shiny || s.rarity === "legendary" ? GOLD : INK, "center", 700);
  // Halo + portrait.
  const halo = ctx.createRadialGradient(W / 2, y + 158, 8, W / 2, y + 158, 190);
  halo.addColorStop(0, `${RARITY[s.rarity].color}55`);
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(W / 2, y + 158, 190, 0, Math.PI * 2);
  ctx.fill();
  drawFish(ctx, W / 2, y + 158, clamp(120 + c.kg * 8, 130, 230), s, {
    wiggle: Math.sin(t * 6) * 0.55, t, shiny: c.shiny, mouthOpen: true,
  });
  if (c.shiny) {
    ctx.fillStyle = "#ffe9a8";
    for (let i = 0; i < 7; i++) {
      drawSparkle(ctx, W / 2 + Math.sin(t * 3 + i * 2.4) * 190,
        y + 158 + Math.cos(t * 2.6 + i * 1.9) * 78, 11);
    }
  }
  text(ctx, s.name, W / 2, y + 252, 34, "#ffffff", "center", 700);
  text(ctx, `${rarityStars(s.rarity)} ${RARITY[s.rarity].label} · ${LOCATION_BY_ID[s.loc].name}`,
    W / 2, y + 286, 18, RARITY[s.rarity].color, "center", 700);
  text(ctx, `${c.kg.toFixed(2)} kg · worth ${c.value} coins${c.isNew ? " · NEW species for the atlas!" : ""}`,
    W / 2, y + 318, 19, "#ffe9a8", "center", 700);
  text(ctx, s.blurb, W / 2, y + 348, 15.5, DIM, "center");
  button(ctx, state, W / 2 - 130, y + h - 58, 260, 48, "Into the creel  (Space)", "dismissCatch", null,
    { primary: true, size: 18 });
  ctx.restore();
}

export function drawDayEnd(ctx, state) {
  const d = state.daySummary;
  if (!d) return;
  ctx.save();
  ctx.fillStyle = "rgba(4,12,24,0.62)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 320, 96, 640, 528, d.festival ? "🏮 Festival Day — Final Ledger" : `🌙 Day ${d.day} Ledger`);
  const rows = [
    ["Fish caught today", `${d.caught}`],
    ["Best fish", d.bestName ? `${d.bestName} · ${d.bestKg.toFixed(2)} kg` : "—"],
    ["Creel sold / held", `${d.soldValue}c sold · ${d.heldValue}c held`],
    ["Coins in purse", `${state.coins}`],
    ["Earned this run", `${state.earnedTotal} coins`],
    ["Species in atlas", `${Object.keys(state.journal).length} / 48`],
    ["Promises kept", `${state.completedQuests.length}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 196 + i * 42;
    text(ctx, label, W / 2 - 250, y, 19, DIM, "left");
    text(ctx, value, W / 2 + 250, y, 20, INK, "right", 700);
  });
  if (d.festival) {
    const g = gradeFor(state.earnedTotal);
    text(ctx, `GRADE ${g.grade}`, W / 2, 512, 54, GOLD, "center", 700);
    text(ctx, `${g.title} — the lanterns spell your name tonight.`, W / 2, 552, 18, INK, "center");
    button(ctx, state, W / 2 - 170, 574, 340, 50, "Keep fishing past the festival", "dismissDay", null,
      { primary: true, size: 18 });
  } else {
    text(ctx, `Tomorrow: day ${state.day} · ${seasonForDay(state.day).name}. ${seasonForDay(state.day).note}`,
      W / 2, 516, 16.5, "#ffe9a8", "center");
    button(ctx, state, W / 2 - 140, 548, 280, 52, "☀ Start the new day", "dismissDay", null,
      { primary: true, size: 19 });
  }
  ctx.restore();
}

export function drawTournamentResult(ctx, state) {
  const r = state.tournamentResult;
  if (!r) return;
  ctx.save();
  ctx.fillStyle = "rgba(4,12,24,0.6)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 300, 120, 600, 480, `🏆 ${TOURNAMENT.name} — Results`);
  r.standings.forEach((row, i) => {
    const y = 214 + i * 56;
    const mine = row.name === "You";
    roundRectPath(ctx, W / 2 - 250, y - 24, 500, 48, 12);
    ctx.fillStyle = mine ? "rgba(255,201,94,0.22)" : "rgba(24,52,80,0.6)";
    ctx.fill();
    ctx.strokeStyle = mine ? GOLD : "rgba(160,205,240,0.3)";
    ctx.stroke();
    text(ctx, `${i + 1}.`, W / 2 - 226, y, 20, GOLD, "left", 700);
    text(ctx, row.name, W / 2 - 186, y, 20, INK, "left", 700);
    text(ctx, `${row.kg.toFixed(2)} kg`, W / 2 + 130, y, 19, DIM, "right", 700);
    text(ctx, row.prize ? `+${row.prize}c` : "—", W / 2 + 226, y, 19, GOLD, "right", 700);
  });
  text(ctx, r.place === 1 ? "Champion of the Lantern Cup! The pier applauds."
    : `You placed ${r.place} of ${r.standings.length}. The cup remembers.`,
    W / 2, 512, 18, "#ffe9a8", "center", 700);
  button(ctx, state, W / 2 - 130, 536, 260, 48, "Back to the water", "dismissTournament", null,
    { primary: true, size: 18 });
  ctx.restore();
}
