import { COLORS, CONFIG } from '../core/Config.js';

/**
 * Traces a closed polygon contour onto a 2D canvas context.
 */
export function traceContour(ctx, points) {
  if (!points || points.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.closePath();
}

/**
 * Renders animated deep-ocean swells, reef shimmer, shallow water tide wash,
 * and multi-layered shoreline surf foam.
 */
export function renderWaterLayer(ctx, data, time) {
  const { WORLD_WIDTH, WORLD_HEIGHT } = CONFIG;
  const { contours } = data;

  // 1. Deep Ocean Gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
  oceanGrad.addColorStop(0, '#062033');
  oceanGrad.addColorStop(0.5, COLORS.OCEAN_DEEP);
  oceanGrad.addColorStop(1, '#08263d');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // 2. Animated Ocean Swells & Shimmering Wave Crests
  ctx.save();
  for (let row = 0; row < 15; row++) {
    const baseY = 28 + row * 58;
    const drift = Math.sin(time * 0.85 + row * 0.7) * 22;
    for (let col = 0; col < 10; col++) {
      const wx = 32 + col * 145 + drift + (row % 2) * 72;
      const wy = baseY + Math.cos(time * 1.15 + col * 0.9) * 3.5;
      const alpha = 0.09 + 0.07 * Math.sin(time * 1.6 + row + col);
      ctx.strokeStyle = `rgba(145, 228, 248, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 24, wy - 5.5, wx + 48, wy);
      ctx.stroke();

      // Secondary trailing crest highlight
      ctx.strokeStyle = `rgba(210, 248, 255, ${(alpha * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(wx + 12, wy + 7);
      ctx.quadraticCurveTo(wx + 28, wy + 3, wx + 44, wy + 7);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 3. Outer Coral Reef Shelf & Underwater Caustic Shimmer
  ctx.fillStyle = COLORS.OCEAN_MID;
  traceContour(ctx, contours.reefOuter);
  ctx.fill();

  ctx.save();
  const reefPulse = 0.1 + 0.06 * Math.sin(time * 1.5);
  ctx.strokeStyle = `rgba(56, 189, 248, ${reefPulse.toFixed(3)})`;
  ctx.lineWidth = 6;
  traceContour(ctx, contours.reefOuter);
  ctx.stroke();
  ctx.restore();

  // 4. Turquoise Shallow Water with Tide Wash Pulse
  ctx.fillStyle = COLORS.OCEAN_SHALLOW;
  traceContour(ctx, contours.shallowWater);
  ctx.fill();

  ctx.save();
  const tideWave = Math.sin(time * 1.9);
  ctx.strokeStyle = `rgba(165, 243, 252, ${(0.18 + 0.08 * tideWave).toFixed(3)})`;
  ctx.lineWidth = 4 + tideWave * 1.4;
  traceContour(ctx, contours.shallowWater);
  ctx.stroke();
  ctx.restore();

  // 5. Multi-ring Animated Shoreline Surf Foam
  ctx.save();
  const foamPulse = 3.2 + Math.sin(time * 2.2) * 1.8;
  ctx.strokeStyle = COLORS.WATER_FOAM;
  ctx.lineWidth = foamPulse;
  traceContour(ctx, contours.wetSand);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(240, 253, 255, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -time * 16;
  traceContour(ctx, contours.wetSand);
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders the eastern coral lagoon with depth gradient and animated tidal ripples.
 */
export function renderLagoonWater(ctx, contours, lagoonCenter, time) {
  ctx.fillStyle = COLORS.SAND_WET;
  traceContour(ctx, contours.lagoonRim);
  ctx.fill();

  const lagoonGrad = ctx.createRadialGradient(
    lagoonCenter.x - 10,
    lagoonCenter.y - 6,
    8,
    lagoonCenter.x,
    lagoonCenter.y,
    88
  );
  lagoonGrad.addColorStop(0, '#16768c');
  lagoonGrad.addColorStop(0.65, '#2596ad');
  lagoonGrad.addColorStop(1, '#39b5c9');

  ctx.fillStyle = lagoonGrad;
  traceContour(ctx, contours.lagoonWater);
  ctx.fill();

  // Animated lagoon shoreline edge foam
  ctx.save();
  ctx.strokeStyle = `rgba(224, 252, 255, ${(0.35 + 0.15 * Math.sin(time * 2.4)).toFixed(3)})`;
  ctx.lineWidth = 2.2;
  traceContour(ctx, contours.lagoonWater);
  ctx.stroke();

  // Sparkle ripples & concentric wave arcs
  ctx.strokeStyle = 'rgba(220, 252, 255, 0.48)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 5; i++) {
    const rx = lagoonCenter.x - 42 + i * 21;
    const ry = lagoonCenter.y - 10 + Math.sin(time * 2 + i * 0.9) * 7;
    const radius = 7 + Math.sin(time * 2.5 + i) * 3;
    ctx.beginPath();
    ctx.arc(rx, ry, Math.max(3, radius), 0, Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders beach sand ripples/pebbles, tropical grass tufts, and plateau cliff wall shading.
 */
export function renderTerrainDetails(ctx, data, time) {
  const { contours, sandDetails = [], grassTufts = [] } = data;

  // Beach sand pebbles & tide ripples
  ctx.save();
  for (const item of sandDetails) {
    if (item.kind === 'pebble') {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.ellipse(item.x, item.y, item.r, item.r * 0.65, item.rot || 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'ripple') {
      ctx.strokeStyle = 'rgba(182, 150, 96, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(item.x - item.w * 0.5, item.y);
      ctx.quadraticCurveTo(item.x, item.y - 3, item.x + item.w * 0.5, item.y);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Swaying grass tufts across island interior and plateau
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.6;
  for (const tuft of grassTufts) {
    const sway = Math.sin(time * 2.2 + tuft.seed) * 2.1;
    ctx.strokeStyle = tuft.color;
    ctx.beginPath();
    ctx.moveTo(tuft.x - 2, tuft.y);
    ctx.quadraticCurveTo(tuft.x - 4 + sway * 0.5, tuft.y - 5, tuft.x - 5 + sway, tuft.y - 9);
    ctx.moveTo(tuft.x, tuft.y);
    ctx.quadraticCurveTo(tuft.x + sway * 0.6, tuft.y - 6, tuft.x + sway, tuft.y - 11);
    ctx.moveTo(tuft.x + 2, tuft.y);
    ctx.quadraticCurveTo(tuft.x + 4 + sway * 0.5, tuft.y - 5, tuft.x + 5 + sway, tuft.y - 8.5);
    ctx.stroke();
  }
  ctx.restore();

  // Plateau cliff wall shading & rock striations
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  const basePts = contours.plateauBase;
  ctx.moveTo(basePts[0].x + 5, basePts[0].y + 8);
  for (let i = 1; i < basePts.length; i++) {
    ctx.lineTo(basePts[i].x + 5, basePts[i].y + 8);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = COLORS.CLIFF_EDGE;
  traceContour(ctx, contours.plateauBase);
  ctx.fill();

  // Vertical cliff striations along the outer plateau rim
  ctx.strokeStyle = 'rgba(54, 42, 29, 0.42)';
  ctx.lineWidth = 2;
  const topPts = contours.plateauTop;
  for (let i = 0; i < basePts.length; i += 4) {
    const bp = basePts[i];
    const tp = topPts[i % topPts.length];
    ctx.beginPath();
    ctx.moveTo(tp.x, tp.y);
    ctx.lineTo(bp.x, bp.y);
    ctx.stroke();
  }

  ctx.fillStyle = COLORS.PLATEAU_GRASS;
  traceContour(ctx, contours.plateauTop);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  traceContour(ctx, contours.plateauTop);
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders subtle drifting sea-breeze motes across the island.
 */
export function renderAmbientBreeze(ctx, time) {
  const { WORLD_WIDTH, WORLD_HEIGHT } = CONFIG;
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const seed = i * 1.73;
    const x = ((i * 193 + time * (16 + (i % 4) * 4)) % (WORLD_WIDTH + 60)) - 30;
    const y = ((i * 137 + Math.sin(time * 0.7 + seed) * 28) % WORLD_HEIGHT + WORLD_HEIGHT) % WORLD_HEIGHT;
    const alpha = 0.16 + 0.12 * Math.sin(time * 1.8 + seed);
    ctx.fillStyle = `rgba(254, 249, 195, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.8 + (i % 2) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Renders faceted boulders (with moss/crack detail), low rocks, and lagoon stepping stones.
 */
export function drawRockProp(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);

  if (rock.variant === 'stepping') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(2, 3, rock.radius, rock.radius * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = COLORS.ROCK_MID;
    ctx.beginPath();
    ctx.ellipse(0, 0, rock.radius, rock.radius * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = COLORS.ROCK_LIGHT;
    ctx.beginPath();
    ctx.ellipse(-3, -2, rock.radius * 0.6, rock.radius * 0.35, -0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(220, 252, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rock.radius + 1.5, rock.radius * 0.74, 0, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const r = rock.radius;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(3, 6, r * 1.05, r * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.ROCK_DARK;
  ctx.beginPath();
  ctx.moveTo(-r, 2);
  ctx.lineTo(-r * 0.7, -r * 0.72);
  ctx.lineTo(r * 0.15, -r * 0.92);
  ctx.lineTo(r * 0.92, -r * 0.35);
  ctx.lineTo(r, 4);
  ctx.quadraticCurveTo(0, r * 0.55, -r, 2);
  ctx.fill();

  ctx.fillStyle = COLORS.ROCK_MID;
  ctx.beginPath();
  ctx.moveTo(-r * 0.8, 0);
  ctx.lineTo(-r * 0.55, -r * 0.62);
  ctx.lineTo(r * 0.12, -r * 0.78);
  ctx.lineTo(r * 0.52, -r * 0.15);
  ctx.lineTo(-r * 0.1, r * 0.2);
  ctx.closePath();
  ctx.fill();

  // Facet highlight & fissure crack on large boulders
  ctx.fillStyle = COLORS.ROCK_LIGHT;
  ctx.beginPath();
  ctx.ellipse(-r * 0.25, -r * 0.42, r * 0.32, r * 0.16, -0.3, 0, Math.PI * 2);
  ctx.fill();

  if (rock.variant === 'boulder') {
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r * 0.08, -r * 0.62);
    ctx.lineTo(r * 0.2, -r * 0.18);
    ctx.lineTo(r * 0.45, -r * 0.02);
    ctx.stroke();

    // Moss patch
    ctx.fillStyle = 'rgba(70, 138, 77, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.45, -r * 0.18, r * 0.22, r * 0.12, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders swaying flowering coastal shrubs and tropical ferns.
 */
export function drawBushProp(ctx, bush, time) {
  const sway = Math.sin(time * 2 + bush.seed) * 1.4;
  const r = bush.radius;

  ctx.save();
  ctx.translate(bush.x, bush.y);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 5, r * 1.05, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.LEAF_DARK;
  ctx.beginPath();
  ctx.arc(-r * 0.45, -2, r * 0.62, 0, Math.PI * 2);
  ctx.arc(r * 0.45, -1, r * 0.6, 0, Math.PI * 2);
  ctx.arc(0, -r * 0.38, r * 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.LEAF_MID;
  ctx.beginPath();
  ctx.arc(-r * 0.35 + sway * 0.4, -5, r * 0.5, 0, Math.PI * 2);
  ctx.arc(r * 0.35 + sway * 0.4, -4, r * 0.48, 0, Math.PI * 2);
  ctx.arc(sway * 0.6, -r * 0.48, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = COLORS.LEAF_LIGHT;
  ctx.beginPath();
  ctx.arc(-r * 0.12 + sway, -r * 0.52, r * 0.34, 0, Math.PI * 2);
  ctx.fill();

  if (bush.hasFlowers) {
    for (const [fx, fy] of [
      [-r * 0.38, -6],
      [r * 0.32, -9],
      [2, -r * 0.62],
    ]) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(fx + sway * 0.5, fy, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(fx + sway * 0.5, fy, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Renders segmented coconut palm trunks or sturdy banyan trunks.
 */
export function drawTreeTrunkProp(ctx, tree, time) {
  const s = tree.scale;
  const sway = Math.sin(time * 1.6 + tree.seed) * (tree.variant === 'banyan' ? 1.2 : 3);
  const topX = tree.lean * 45 * s + sway;
  const topY = (tree.variant === 'banyan' ? -54 : -66) * s;

  ctx.save();
  ctx.translate(tree.x, tree.y);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.ellipse(14 * s, 4, (tree.variant === 'banyan' ? 28 : 24) * s, 10 * s, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS.TRUNK_DARK;
  ctx.lineWidth = (tree.variant === 'banyan' ? 14 : 11) * s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(topX * 0.45, topY * 0.5, topX, topY);
  ctx.stroke();

  ctx.strokeStyle = COLORS.TRUNK_LIGHT;
  ctx.lineWidth = (tree.variant === 'banyan' ? 9 : 7) * s;
  ctx.beginPath();
  ctx.moveTo(-1, -1);
  ctx.quadraticCurveTo(topX * 0.45 - 1, topY * 0.5, topX - 1, topY);
  ctx.stroke();

  // Bark ring notches along palm trunks
  if (tree.variant !== 'banyan') {
    ctx.strokeStyle = 'rgba(72, 44, 22, 0.45)';
    ctx.lineWidth = 1.4;
    for (let t = 0.2; t <= 0.85; t += 0.16) {
      const omt = 1 - t;
      const bx = 2 * omt * t * (topX * 0.45) + t * t * topX;
      const by = 2 * omt * t * (topY * 0.5) + t * t * topY;
      ctx.beginPath();
      ctx.moveTo(bx - 4 * s, by);
      ctx.lineTo(bx + 4 * s, by + 1);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Renders swaying palm fronds or layered banyan foliage canopies with player fade.
 */
export function drawTreeCanopyProp(ctx, tree, player, time) {
  const s = tree.scale;
  const isBanyan = tree.variant === 'banyan';
  const sway = Math.sin(time * 1.6 + tree.seed) * (isBanyan ? 1.2 : 3);
  const topX = tree.x + tree.lean * 45 * s + sway;
  const topY = tree.y - (isBanyan ? 54 : 66) * s;

  const distToPlayer = Math.hypot(player.x - topX, player.y - topY);
  const alpha = distToPlayer < 48 * s ? 0.52 : 1;

  ctx.save();
  ctx.translate(topX, topY);
  ctx.globalAlpha = alpha;

  if (isBanyan) {
    const breeze = Math.sin(time * 1.4 + tree.seed) * 1.8;
    ctx.fillStyle = COLORS.LEAF_DARK;
    for (const [cx, cy, cr] of [
      [-18 * s, 2 * s, 21 * s],
      [18 * s, 3 * s, 20 * s],
      [0, -10 * s, 24 * s],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = COLORS.LEAF_MID;
    for (const [cx, cy, cr] of [
      [-14 * s + breeze * 0.4, -3 * s, 17 * s],
      [14 * s + breeze * 0.4, -2 * s, 16 * s],
      [breeze * 0.6, -13 * s, 19 * s],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = COLORS.LEAF_LIGHT;
    ctx.beginPath();
    ctx.arc(-4 * s + breeze, -14 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Coconut cluster
  ctx.fillStyle = '#5c3a1e';
  for (const [cx, cy] of [
    [-4 * s, 4 * s],
    [4 * s, 4 * s],
    [0, 7 * s],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // Feathered palm fronds
  const frondCount = 6;
  for (let i = 0; i < frondCount; i++) {
    const baseAngle = (i / frondCount) * Math.PI * 2 + tree.seed * 0.3;
    const frondSway = Math.sin(time * 2.1 + tree.seed + i) * 0.08;
    ctx.save();
    ctx.rotate(baseAngle + frondSway);

    ctx.fillStyle = i % 2 === 0 ? COLORS.LEAF_MID : COLORS.LEAF_DARK;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(22 * s, -12 * s, 44 * s, 4 * s);
    ctx.quadraticCurveTo(22 * s, 4 * s, 0, 2 * s);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = COLORS.LEAF_LIGHT;
    ctx.beginPath();
    ctx.moveTo(2 * s, 0);
    ctx.quadraticCurveTo(20 * s, -9 * s, 38 * s, 1 * s);
    ctx.quadraticCurveTo(18 * s, -2 * s, 2 * s, 0);
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders wooden directional trail signposts at expedition junctions.
 */
export function drawSignpostProp(ctx, sign) {
  ctx.save();
  ctx.translate(sign.x, sign.y);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(2, 3, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden post
  ctx.fillStyle = '#6b472b';
  ctx.strokeStyle = '#3d2513';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-2.5, -24, 5, 25);
  ctx.strokeRect(-2.5, -24, 5, 25);

  // Directional plaque
  const dir = sign.dir === 'left' ? -1 : 1;
  ctx.fillStyle = '#c89b62';
  ctx.beginPath();
  ctx.moveTo(-14 * dir, -22);
  ctx.lineTo(12 * dir, -22);
  ctx.lineTo(18 * dir, -17);
  ctx.lineTo(12 * dir, -12);
  ctx.lineTo(-14 * dir, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (sign.label) {
    ctx.font = '700 8.5px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(sign.label, 0, -28);
  }

  ctx.restore();
}

/**
 * Renders red-amber expedition hazard stakes marking unstable scree or tidal silt.
 */
export function drawHazardStakeProp(ctx, stake, time) {
  const flutter = Math.sin(time * 4.5 + stake.x * 0.05) * 2.2;
  ctx.save();
  ctx.translate(stake.x, stake.y);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.beginPath();
  ctx.ellipse(1, 2, 6, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -19);
  ctx.stroke();

  // Warning pennant
  ctx.fillStyle = stake.kind === 'water' ? '#f59e0b' : '#f87171';
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.lineTo(12, -16 + flutter * 0.5);
  ctx.lineTo(0, -12);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

