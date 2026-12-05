import { COLORS, CONFIG } from '../core/Config.js';
import {
  renderAmbientBreeze,
  renderLagoonWater,
  renderTerrainDetails,
  renderWaterLayer,
  traceContour,
} from './EnvironmentRenderer.js';

const ISLAND_CENTER = { x: CONFIG.WORLD_WIDTH / 2, y: CONFIG.WORLD_HEIGHT / 2 - 12 };
const ISLAND_RADII = { rx: 575, ry: 325 };
const PLATEAU_CENTER = { x: 725, y: 382 };
const PLATEAU_RADII = { rx: 205, ry: 118 };
const LAGOON_CENTER = { x: 1005, y: 505 };
const LAGOON_RADII = { rx: 86, ry: 52 };

/**
 * Computes organic coastline wobble factor for a given polar angle.
 */
function coastWobble(angle) {
  return (
    1 +
    0.075 * Math.sin(angle * 3 + 0.6) +
    0.045 * Math.cos(angle * 5 - 1.1) +
    0.025 * Math.sin(angle * 7 + 0.3)
  );
}

/**
 * Computes organic plateau contour wobble factor.
 */
function plateauWobble(angle) {
  return 1 + 0.06 * Math.sin(angle * 4 - 0.5) + 0.04 * Math.cos(angle * 3 + 0.8);
}

/**
 * Generates an array of {x, y} vertices along a closed wobbly ellipse.
 */
function buildContour(center, radii, wobbleFn, scale = 1, steps = 110) {
  const points = [];
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const w = wobbleFn(angle) * scale;
    points.push({
      x: center.x + Math.cos(angle) * radii.rx * w,
      y: center.y + Math.sin(angle) * radii.ry * w,
    });
  }
  return points;
}

/**
 * Builds deterministic Level 1 tropical island layout: terrain contours,
 * props (trees, bushes, rocks), decorations, dock, ramps, and survey markers.
 */
export function createTropicalIslandData() {
  const contours = {
    reefOuter: buildContour(ISLAND_CENTER, ISLAND_RADII, coastWobble, 1.16),
    shallowWater: buildContour(ISLAND_CENTER, ISLAND_RADII, coastWobble, 1.04),
    wetSand: buildContour(ISLAND_CENTER, ISLAND_RADII, coastWobble, 0.96),
    drySand: buildContour(ISLAND_CENTER, ISLAND_RADII, coastWobble, 0.91),
    grassOuter: buildContour(ISLAND_CENTER, ISLAND_RADII, coastWobble, 0.72),
    grassInner: buildContour(ISLAND_CENTER, ISLAND_RADII, coastWobble, 0.56),
    plateauBase: buildContour(PLATEAU_CENTER, PLATEAU_RADII, plateauWobble, 1.05, 72),
    plateauTop: buildContour(PLATEAU_CENTER, PLATEAU_RADII, plateauWobble, 0.97, 72),
    lagoonRim: buildContour(LAGOON_CENTER, LAGOON_RADII, (a) => 1 + 0.08 * Math.sin(a * 3), 1.12, 48),
    lagoonWater: buildContour(LAGOON_CENTER, LAGOON_RADII, (a) => 1 + 0.08 * Math.sin(a * 3), 1.0, 48),
  };

  // Wooden dock on the southern beach
  const dock = { x: 688, y: 695, width: 64, height: 84, elevation: 6 };

  // Two gentle ramps climbing up to the central plateau (elevation 0 -> 16)
  const ramps = [
    { x: 545, y: 448, width: 72, height: 56, angle: -0.35, climb: 'ne' }, // SW ramp (bottom-left 0 -> top-right 16)
    { x: 862, y: 318, width: 70, height: 54, angle: -0.35, climb: 'sw' }, // NE ramp (top-right 0 -> bottom-left 16)
  ];

  const trees = [
    { x: 315, y: 310, scale: 1.05, lean: -0.18, seed: 1.1 },
    { x: 380, y: 245, scale: 0.95, lean: 0.14, seed: 2.4 },
    { x: 465, y: 210, scale: 1.1, lean: -0.1, seed: 3.7 },
    { x: 280, y: 440, scale: 1.0, lean: -0.2, seed: 4.2 },
    { x: 345, y: 525, scale: 0.92, lean: 0.16, seed: 5.5 },
    { x: 445, y: 590, scale: 1.08, lean: -0.12, seed: 6.1, variant: 'banyan' },
    { x: 575, y: 635, scale: 0.95, lean: 0.2, seed: 0.8 },
    { x: 855, y: 615, scale: 1.04, lean: -0.15, seed: 2.9, variant: 'banyan' },
    { x: 935, y: 645, scale: 0.9, lean: 0.18, seed: 4.9 },
    { x: 1095, y: 565, scale: 1.05, lean: 0.22, seed: 1.9 },
    { x: 1145, y: 430, scale: 1.12, lean: 0.15, seed: 3.1, variant: 'banyan' },
    { x: 1095, y: 300, scale: 0.96, lean: -0.14, seed: 5.2 },
    { x: 965, y: 215, scale: 1.05, lean: 0.12, seed: 6.4 },
    { x: 830, y: 170, scale: 0.92, lean: -0.17, seed: 0.4 },
    { x: 590, y: 165, scale: 1.0, lean: 0.11, seed: 2.1, variant: 'banyan' },
    { x: 645, y: 345, scale: 0.94, lean: -0.12, seed: 3.9 }, // Plateau palm
    { x: 825, y: 415, scale: 1.0, lean: 0.16, seed: 4.7 }, // Plateau palm
  ];

  // Low bushes can be jumped over (height = 17); solid bushes block ground movement
  const bushes = [
    { x: 365, y: 395, radius: 20, height: 17, hasFlowers: true, seed: 0.5 },
    { x: 485, y: 295, radius: 18, height: 17, hasFlowers: false, seed: 1.4 },
    { x: 530, y: 560, radius: 21, height: 17, hasFlowers: true, seed: 2.2 },
    { x: 620, y: 245, radius: 19, height: 17, hasFlowers: true, seed: 3.0 },
    { x: 790, y: 220, radius: 20, height: 17, hasFlowers: false, seed: 3.8 },
    { x: 930, y: 335, radius: 21, height: 17, hasFlowers: true, seed: 4.5 },
    { x: 1065, y: 385, radius: 18, height: 17, hasFlowers: false, seed: 5.1 },
    { x: 915, y: 575, radius: 20, height: 17, hasFlowers: true, seed: 5.9 },
    { x: 635, y: 420, radius: 17, height: 17, hasFlowers: true, seed: 1.1 }, // Plateau bush
    { x: 800, y: 340, radius: 18, height: 17, hasFlowers: false, seed: 2.7 }, // Plateau bush
    { x: 430, y: 485, radius: 22, height: 17, hasFlowers: true, seed: 4.1 },
    { x: 1015, y: 265, radius: 19, height: 17, hasFlowers: true, seed: 6.2 },
  ];

  // Tall boulders (height: 999) block even mid-jump; low rocks (height: 14) can be vaulted over
  const rocks = [
    { x: 255, y: 375, radius: 24, height: 999, variant: 'boulder' },
    { x: 495, y: 650, radius: 16, height: 14, variant: 'low' },
    { x: 615, y: 675, radius: 15, height: 14, variant: 'low' },
    { x: 825, y: 665, radius: 17, height: 14, variant: 'low' },
    { x: 1175, y: 505, radius: 26, height: 999, variant: 'boulder' },
    { x: 1020, y: 190, radius: 23, height: 999, variant: 'boulder' },
    { x: 755, y: 135, radius: 22, height: 999, variant: 'boulder' },
    { x: 525, y: 155, radius: 24, height: 999, variant: 'boulder' },
    { x: 675, y: 298, radius: 15, height: 14, variant: 'low' }, // Plateau stepping stone
    { x: 775, y: 465, radius: 16, height: 14, variant: 'low' }, // Plateau stepping stone
    { x: 965, y: 505, radius: 15, height: 0, variant: 'stepping' }, // Lagoon stepping stone
    { x: 1008, y: 510, radius: 15, height: 0, variant: 'stepping' }, // Lagoon stepping stone
    { x: 1050, y: 500, radius: 15, height: 0, variant: 'stepping' }, // Lagoon stepping stone
    { x: 410, y: 635, radius: 20, height: 999, variant: 'boulder' },
  ];

  // Trail signposts and environmental hazard stakes for spatial navigation
  const signposts = [
    { x: 658, y: 585, dir: 'left', label: 'S2 WEST' },
    { x: 525, y: 492, dir: 'right', label: 'RAMP' },
    { x: 635, y: 205, dir: 'right', label: 'S5 RIDGE' },
  ];

  const hazardStakes = [
    { x: 958, y: 454, kind: 'water' },
    { x: 1032, y: 456, kind: 'water' },
    { x: 702, y: 292, kind: 'cliff' },
    { x: 752, y: 295, kind: 'cliff' },
  ];

  // Coastal shells, starfish, and grass flowers (purely decorative)
  const details = [
    { type: 'starfish', x: 640, y: 715, color: '#e76f51', rot: 0.3 },
    { type: 'shell', x: 795, y: 705, color: '#f8edeb', rot: -0.4 },
    { type: 'shell', x: 310, y: 590, color: '#ffd6ba', rot: 0.8 },
    { type: 'starfish', x: 1120, y: 615, color: '#f4a261', rot: 1.1 },
    { type: 'shell', x: 1220, y: 370, color: '#f8edeb', rot: 0.2 },
    { type: 'shell', x: 220, y: 310, color: '#ffe5d9', rot: -0.7 },
    { type: 'flower', x: 460, y: 400, color: '#fde047' },
    { type: 'flower', x: 560, y: 315, color: '#fb7185' },
    { type: 'flower', x: 880, y: 460, color: '#fde047' },
    { type: 'flower', x: 695, y: 560, color: '#f472b6' },
    { type: 'flower', x: 745, y: 350, color: '#fde047' },
    { type: 'flower', x: 900, y: 260, color: '#fb7185' },
  ];

  // Deterministic beach pebbles and wind-blown sand ripples
  const sandDetails = [];
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2 + 0.2;
    const scale = 0.78 + ((i * 7) % 5) * 0.032;
    const w = coastWobble(angle) * scale;
    const x = ISLAND_CENTER.x + Math.cos(angle) * ISLAND_RADII.rx * w;
    const y = ISLAND_CENTER.y + Math.sin(angle) * ISLAND_RADII.ry * w;
    if (i % 2 === 0) {
      sandDetails.push({
        kind: 'pebble',
        x,
        y,
        r: 2.4 + (i % 3) * 0.9,
        rot: i * 0.6,
        color: i % 4 === 0 ? '#a89a84' : '#bfa982',
      });
    } else {
      sandDetails.push({ kind: 'ripple', x, y, w: 18 + (i % 3) * 6 });
    }
  }

  // Deterministic grass tufts scattered across interior & plateau
  const grassTufts = [];
  for (let i = 0; i < 34; i++) {
    const angle = (i / 34) * Math.PI * 2 + 0.15;
    const onPlateau = i >= 26;
    const x = onPlateau
      ? PLATEAU_CENTER.x + Math.cos(angle * 2.1) * (PLATEAU_RADII.rx * (0.35 + (i % 4) * 0.14))
      : ISLAND_CENTER.x + Math.cos(angle) * (ISLAND_RADII.rx * (0.32 + (i % 5) * 0.07));
    const y = onPlateau
      ? PLATEAU_CENTER.y + Math.sin(angle * 2.1) * (PLATEAU_RADII.ry * (0.35 + (i % 4) * 0.14))
      : ISLAND_CENTER.y + Math.sin(angle) * (ISLAND_RADII.ry * (0.32 + (i % 5) * 0.07));
    const lDist = Math.hypot((x - LAGOON_CENTER.x) / LAGOON_RADII.rx, (y - LAGOON_CENTER.y) / LAGOON_RADII.ry);
    if (lDist < 1.15) continue;
    grassTufts.push({
      x,
      y,
      seed: i * 0.77,
      color: onPlateau ? '#4f9a50' : i % 2 === 0 ? '#3a7a42' : '#529b56',
    });
  }

  const surveyPoints = [
    {
      id: 'south-dock',
      code: 'S1',
      name: 'South Pier Landing',
      region: 'Southern Shore',
      terrainType: 'Coastal Sand & Timber Pier',
      x: 720,
      y: 650,
      elevation: 0,
      overallRisk: 'LOW',
      summary:
        'Firm packed sand transitions cleanly from the wooden landing dock toward inland footpaths.',
      risks: {
        steepTerrain: { level: 'LOW', detail: 'Flat 2° beach grade; easy equipment offload.' },
        waterHazards: { level: 'MODERATE', detail: 'Gentle lapping surf at high tide; stay north of wet sand.' },
        unstableGround: { level: 'LOW', detail: 'Compacted coastal sand holds steady footing.' },
        vegetation: { level: 'LOW', detail: 'Open shoreline with sparse palm clusters.' },
      },
      routeHint: 'All northward routes depart from here; inland trails diverge just north of the beach.',
      completed: false,
      scanProgress: 0,
    },
    {
      id: 'emerald-grove',
      code: 'S2',
      name: 'Emerald Canopy Post',
      region: 'Western Palm Grove',
      terrainType: 'Root-Bound Tropical Forest',
      x: 385,
      y: 345,
      elevation: 0,
      overallRisk: 'LOW',
      summary:
        'A sheltered corridor beneath mature palms where dense root networks stabilize the soil all the way north.',
      risks: {
        steepTerrain: { level: 'LOW', detail: 'Gentle rolling ground (4° slope) with no cliff drops.' },
        waterHazards: { level: 'LOW', detail: 'Well above tide line; dry drainage channels.' },
        unstableGround: { level: 'LOW', detail: 'Interlocking palm roots prevent mudslides and sinkage.' },
        vegetation: { level: 'MODERATE', detail: 'Flowering ferns require light clearing along the trail.' },
      },
      routeHint: 'Western Canopy Corridor stays dry and stable around the central cliffs.',
      completed: false,
      scanProgress: 0,
    },
    {
      id: 'coral-lagoon',
      code: 'S3',
      name: 'Coral Lagoon Station',
      region: 'Eastern Tide Pool',
      terrainType: 'Tidal Basin & Saturated Mudflats',
      x: 995,
      y: 425,
      elevation: 0,
      overallRisk: 'HIGH',
      summary:
        'Strong tidal inflow submerges the eastern shoreline and turns surrounding flats into soft, sinking silt.',
      risks: {
        steepTerrain: { level: 'LOW', detail: 'Flat basin floor with minor stepping-stone ledges.' },
        waterHazards: { level: 'HIGH', detail: 'Rapid tidal surge floods the eastern basin and slick stones.' },
        unstableGround: { level: 'HIGH', detail: 'Waterlogged silt and shifting sand trap heavy packs.' },
        vegetation: { level: 'MODERATE', detail: 'Tangling coastal shrubs obscure submerged drop-offs.' },
      },
      routeHint: 'Eastern Lagoon Coastline faces severe flooding and unstable mudflats.',
      completed: false,
      scanProgress: 0,
    },
    {
      id: 'highland-ridge',
      code: 'S4',
      name: 'Highland Ridge Cairn',
      region: 'Central Plateau',
      terrainType: 'Elevated Basalt Plateau (16m)',
      x: 725,
      y: 385,
      elevation: 16,
      overallRisk: 'HIGH',
      summary:
        'High vantage point above the island, but its northern rim ends in sheer cliffs and fractured loose scree.',
      risks: {
        steepTerrain: { level: 'HIGH', detail: 'Sheer 16m northern cliff face with no safe descent ramp.' },
        waterHazards: { level: 'LOW', detail: 'Dry elevated rock well clear of ocean tides.' },
        unstableGround: { level: 'HIGH', detail: 'Crumbly basalt scree along the rim slides under load.' },
        vegetation: { level: 'LOW', detail: 'Thin highland grass and scattered boulders.' },
      },
      routeHint: 'Central Highland Crossing saves distance but drops over sheer, unstable cliffs.',
      completed: false,
      scanProgress: 0,
    },
    {
      id: 'north-overlook',
      code: 'S5',
      name: 'North Horizon Overlook',
      region: 'Northern Cliffside',
      terrainType: 'Windward Grassy Saddle',
      x: 695,
      y: 175,
      elevation: 0,
      overallRisk: 'MODERATE',
      summary:
        'Final extraction ridge. Only the western saddle arrives on solid grass; central cliffs and eastern flats fail.',
      risks: {
        steepTerrain: { level: 'MODERATE', detail: 'Western saddle slopes smoothly; central wall is impassable.' },
        waterHazards: { level: 'LOW', detail: 'Elevated ridge keeps extraction beacon above ocean spray.' },
        unstableGround: { level: 'LOW', detail: 'Firm turf on the western approach; rocky debris near center.' },
        vegetation: { level: 'LOW', detail: 'Clear sightlines across the northern ridge.' },
      },
      routeHint: 'Extraction target: approaches cleanly from the Western Canopy Corridor.',
      completed: false,
      scanProgress: 0,
    },
  ];

  const expeditionRoutes = [
    {
      id: 'route-west',
      code: 'ROUTE A',
      name: 'Western Canopy Corridor',
      stationCodes: ['S1', 'S2', 'S5'],
      riskLabel: 'Assessed via S1, S2, S5',
      description:
        'Follows the compacted trail northwest through Emerald Canopy Post and curves smoothly onto the North Horizon saddle.',
      waypoints: [
        { x: 720, y: 650 },
        { x: 560, y: 545 },
        { x: 385, y: 345 },
        { x: 470, y: 215 },
        { x: 695, y: 175 },
      ],
      isSafest: true,
      color: '#2dd4bf',
      evaluation: {
        title: 'Western Canopy Corridor Verified Safe!',
        summary:
          'Your field surveys correctly identified that the Western Canopy Corridor avoids both the sheer northern cliffs (S4) and the flooded lagoon silt (S3), guiding the team over firm root-bound soil to North Horizon Overlook.',
      },
    },
    {
      id: 'route-central',
      code: 'ROUTE B',
      name: 'Central Highland Crossing',
      stationCodes: ['S1', 'S4', 'S5'],
      riskLabel: 'Assessed via S1, S4, S5',
      description:
        'Cuts straight north up the SW ramp across the Central Plateau toward North Horizon Overlook.',
      waypoints: [
        { x: 720, y: 650 },
        { x: 580, y: 475 },
        { x: 725, y: 385 },
        { x: 710, y: 260 },
        { x: 695, y: 175 },
      ],
      isSafest: false,
      color: '#f59e0b',
      evaluation: {
        title: 'Blocked by Sheer Cliffs & Loose Scree!',
        summary:
          'As recorded at Highland Ridge Cairn (S4), the northern plateau edge has a sheer 16m drop with no descent ramp and unstable basalt scree, forcing the expedition to abort.',
      },
    },
    {
      id: 'route-east',
      code: 'ROUTE C',
      name: 'Eastern Lagoon Coastline',
      stationCodes: ['S1', 'S3', 'S5'],
      riskLabel: 'Assessed via S1, S3, S5',
      description:
        'Skirts the eastern tide pool and stepping stones past Coral Lagoon Station before looping north.',
      waypoints: [
        { x: 720, y: 650 },
        { x: 895, y: 575 },
        { x: 995, y: 425 },
        { x: 910, y: 250 },
        { x: 695, y: 175 },
      ],
      isSafest: false,
      color: '#f87171',
      evaluation: {
        title: 'Flooded by Tidal Surge & Unstable Silt!',
        summary:
          'As recorded at Coral Lagoon Station (S3), rising tidal surges submerged the eastern basin and saturated the mudflats into sinking silt, halting the expedition.',
      },
    },
  ];

  return {
    contours,
    dock,
    ramps,
    trees,
    bushes,
    rocks,
    details,
    sandDetails,
    grassTufts,
    signposts,
    hazardStakes,
    surveyPoints,
    expeditionRoutes,
  };
}

export { ISLAND_CENTER, ISLAND_RADII, PLATEAU_CENTER, PLATEAU_RADII, LAGOON_CENTER, LAGOON_RADII };

/**
 * Queries terrain zone, ground elevation, and water depth at world (x, y).
 */
export function sampleIslandTerrain(x, y, data) {
  // Check wooden dock first
  const { dock, ramps } = data;
  if (
    x >= dock.x &&
    x <= dock.x + dock.width &&
    y >= dock.y &&
    y <= dock.y + dock.height
  ) {
    return { zone: 'dock', elevation: dock.elevation, walkable: true, inWater: false };
  }

  // Distance to island coast
  const dx = x - ISLAND_CENTER.x;
  const dy = y - ISLAND_CENTER.y;
  const angle = Math.atan2(dy, dx);
  const w = coastWobble(angle);
  const islandDist = Math.hypot(dx / (ISLAND_RADII.rx * w), dy / (ISLAND_RADII.ry * w));

  if (islandDist >= 1.04) {
    return { zone: 'deep_water', elevation: -8, walkable: false, inWater: true };
  }
  if (islandDist >= 0.94) {
    return { zone: 'shallow_water', elevation: -2, walkable: true, inWater: true };
  }

  // Check lagoon stepping stones before lagoon water
  for (const rock of data.rocks) {
    if (rock.variant === 'stepping') {
      if (Math.hypot(x - rock.x, y - rock.y) <= rock.radius + 4) {
        return { zone: 'stone', elevation: 2, walkable: true, inWater: false };
      }
    }
  }

  // Check eastern lagoon water
  const ldx = x - LAGOON_CENTER.x;
  const ldy = y - LAGOON_CENTER.y;
  const lAngle = Math.atan2(ldy, ldx);
  const lw = 1 + 0.08 * Math.sin(lAngle * 3);
  const lagoonDist = Math.hypot(ldx / (LAGOON_RADII.rx * lw), ldy / (LAGOON_RADII.ry * lw));
  if (lagoonDist < 0.96) {
    return { zone: 'lagoon_water', elevation: -2, walkable: true, inWater: true };
  }

  // Check ramps leading up to the central plateau with smooth slope interpolation
  for (const ramp of ramps) {
    if (
      x >= ramp.x &&
      x <= ramp.x + ramp.width &&
      y >= ramp.y &&
      y <= ramp.y + ramp.height
    ) {
      const u = (x - ramp.x) / ramp.width;
      const v = (y - ramp.y) / ramp.height;
      const progress = ramp.climb === 'sw' ? (1 - u + v) * 0.5 : (u + (1 - v)) * 0.5;
      const clamped = Math.max(0, Math.min(1, progress));
      return { zone: 'ramp', elevation: clamped * 16, walkable: true, inWater: false };
    }
  }

  // Check central plateau elevation
  const pdx = x - PLATEAU_CENTER.x;
  const pdy = y - PLATEAU_CENTER.y;
  const pAngle = Math.atan2(pdy, pdx);
  const pw = plateauWobble(pAngle);
  const plateauDist = Math.hypot(
    pdx / (PLATEAU_RADII.rx * pw),
    pdy / (PLATEAU_RADII.ry * pw)
  );
  if (plateauDist <= 0.98) {
    return { zone: 'plateau', elevation: 16, walkable: true, inWater: false };
  }

  if (islandDist < 0.72) {
    return { zone: 'grass', elevation: 0, walkable: true, inWater: false };
  }
  return { zone: 'sand', elevation: 0, walkable: true, inWater: false };
}

/**
 * Draws the ocean, animated shoreline waves, sand, grass, lagoon, dock, and plateau.
 */
export function renderIslandGround(ctx, data, time) {
  const { WORLD_WIDTH, WORLD_HEIGHT, TILE_SIZE } = CONFIG;
  const { contours, dock, ramps, details } = data;

  // 1-3. Animated Ocean, Reef, Shallow Water & Shoreline Surf Foam
  renderWaterLayer(ctx, data, time);

  // 4. Wet & Dry Beach Sand
  ctx.fillStyle = COLORS.SAND_WET;
  traceContour(ctx, contours.wetSand);
  ctx.fill();

  ctx.fillStyle = COLORS.SAND;
  traceContour(ctx, contours.drySand);
  ctx.fill();

  // Soft inner sunlit sand band
  ctx.save();
  ctx.fillStyle = COLORS.SAND_LIGHT;
  ctx.globalAlpha = 0.45;
  traceContour(ctx, contours.grassOuter);
  ctx.lineWidth = 18;
  ctx.strokeStyle = COLORS.SAND_LIGHT;
  ctx.stroke();
  ctx.restore();

  // 5. Lush Tropical Grass Layers
  ctx.fillStyle = COLORS.GRASS_DARK;
  traceContour(ctx, contours.grassOuter);
  ctx.fill();

  ctx.fillStyle = COLORS.GRASS;
  traceContour(ctx, contours.grassInner);
  ctx.fill();

  // Subtle dirt expedition trails connecting landmarks
  ctx.save();
  ctx.strokeStyle = 'rgba(204, 178, 124, 0.55)';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(720, 705);
  ctx.quadraticCurveTo(690, 610, 580, 480);
  ctx.moveTo(645, 595);
  ctx.quadraticCurveTo(490, 500, 395, 360);
  ctx.moveTo(675, 585);
  ctx.quadraticCurveTo(845, 535, 975, 435);
  ctx.moveTo(890, 345);
  ctx.quadraticCurveTo(820, 240, 705, 190);
  ctx.stroke();
  ctx.restore();

  // 6. Eastern Lagoon
  renderLagoonWater(ctx, contours, LAGOON_CENTER, time);

  // 7. Beach pebbles, grass tufts, and Central Highland Plateau cliff striations
  renderTerrainDetails(ctx, data, time);

  // Wooden / Stone Ramps up to Plateau
  for (const ramp of ramps) {
    ctx.save();
    ctx.fillStyle = '#b99d6e';
    ctx.strokeStyle = '#6e5a3b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(ramp.x, ramp.y, ramp.width, ramp.height, 8);
    ctx.fill();
    ctx.stroke();
    // Ramp step planks
    ctx.strokeStyle = 'rgba(80, 60, 35, 0.45)';
    for (let s = 12; s < ramp.height; s += 12) {
      ctx.beginPath();
      ctx.moveTo(ramp.x + 8, ramp.y + s);
      ctx.lineTo(ramp.x + ramp.width - 8, ramp.y + s);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 8. Southern Wooden Landing Dock
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(dock.x + 4, dock.y + 6, dock.width, dock.height);

  // Support pilings
  ctx.fillStyle = '#4d321c';
  for (const py of [dock.y + 8, dock.y + 52, dock.y + dock.height - 10]) {
    ctx.beginPath();
    ctx.arc(dock.x + 4, py, 5, 0, Math.PI * 2);
    ctx.arc(dock.x + dock.width - 4, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Planks
  ctx.fillStyle = '#9a6b42';
  ctx.fillRect(dock.x, dock.y, dock.width, dock.height);
  ctx.strokeStyle = '#5e3d21';
  ctx.lineWidth = 2;
  for (let py = dock.y; py <= dock.y + dock.height; py += 12) {
    ctx.beginPath();
    ctx.moveTo(dock.x, py);
    ctx.lineTo(dock.x + dock.width, py);
    ctx.stroke();
  }
  ctx.strokeRect(dock.x, dock.y, dock.width, dock.height);
  ctx.restore();

  // 9. Small decorative shells, starfish, and tropical flowers
  for (const item of details) {
    ctx.save();
    ctx.translate(item.x, item.y);
    ctx.rotate(item.rot || 0);
    if (item.type === 'starfish') {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
        ctx.lineTo(Math.cos(a + 0.31) * 3, Math.sin(a + 0.31) * 3);
      }
      ctx.closePath();
      ctx.fill();
    } else if (item.type === 'shell') {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
    } else if (item.type === 'flower') {
      ctx.fillStyle = item.color;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 3.5, Math.sin(a) * 3.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 10. Very faint survey coordinate grid
  ctx.save();
  ctx.strokeStyle = COLORS.GRID_LINE;
  ctx.lineWidth = 1;
  for (let x = 0; x <= WORLD_WIDTH; x += TILE_SIZE) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, WORLD_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= WORLD_HEIGHT; y += TILE_SIZE) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WORLD_WIDTH, y);
    ctx.stroke();
  }
  ctx.restore();

  // 11. Subtle sea-breeze atmosphere motes
  renderAmbientBreeze(ctx, time);
}
