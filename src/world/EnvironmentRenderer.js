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

