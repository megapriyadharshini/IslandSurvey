import { COLORS, CONFIG } from '../core/Config.js';
import {
  drawBushProp,
  drawHazardStakeProp,
  drawRockProp,
  drawSignpostProp,
  drawTreeCanopyProp,
  drawTreeTrunkProp,
} from './EnvironmentRenderer.js';
import {
  createTropicalIslandData,
  renderIslandGround,
  sampleIslandTerrain,
} from './IslandTerrain.js';

/**
 * Represents a playable island level with terrain queries, collision resolution,
 * animated vegetation/water, survey markers, and depth-sorted rendering.
 */
export class Level {
  constructor(levelNumber = 1) {
    this.levelNumber = levelNumber;
    this.worldWidth = CONFIG.WORLD_WIDTH;
    this.worldHeight = CONFIG.WORLD_HEIGHT;
    this.hasShiftingTerrain = levelNumber === 2;
    this.timeLimit = levelNumber === 2 ? CONFIG.LEVEL_2_TIME_LIMIT : null;
    this.time = 0;

    this.island = createTropicalIslandData();
    this.surveyPoints = this.island.surveyPoints;
    this.hazards = [];
    this.routes = this.island.expeditionRoutes;

    this.spawnPoint = { x: 720, y: 712, elevation: 6 };
    this._colliders = this._buildStaticColliders();
  }

  _buildStaticColliders() {
    const list = [];
    for (const tree of this.island.trees) {
      const baseZ = Math.max(0, sampleIslandTerrain(tree.x, tree.y, this.island).elevation);
      list.push({ x: tree.x, y: tree.y, r: 12 * tree.scale, baseZ, height: 999 });
    }
    for (const bush of this.island.bushes) {
      const baseZ = Math.max(0, sampleIslandTerrain(bush.x, bush.y, this.island).elevation);
      list.push({ x: bush.x, y: bush.y, r: bush.radius * 0.85, baseZ, height: bush.height });
    }
    for (const rock of this.island.rocks) {
      if (rock.variant !== 'stepping') {
        const baseZ = Math.max(0, sampleIslandTerrain(rock.x, rock.y, this.island).elevation);
        list.push({ x: rock.x, y: rock.y, r: rock.radius * 0.9, baseZ, height: rock.height });
      }
    }
    for (const sign of this.island.signposts || []) {
      const baseZ = Math.max(0, sampleIslandTerrain(sign.x, sign.y, this.island).elevation);
      list.push({ x: sign.x, y: sign.y, r: 6, baseZ, height: 22 });
    }
    return list;
  }

  get completedSurveys() {
    return this.surveyPoints.filter((point) => point.completed).length;
  }

  get totalSurveys() {
    return this.surveyPoints.length;
  }

  get allSurveysCompleted() {
    return this.totalSurveys > 0 && this.completedSurveys === this.totalSurveys;
  }

  /** Evaluates a selected expedition route once all surveys are complete. */
  evaluateRoute(routeId) {
    const route = this.routes.find((item) => item.id === routeId) || null;
    if (!route) {
      return { success: false, route: null, bonus: 0 };
    }
    return {
      success: route.isSafest,
      route,
      bonus: route.isSafest ? CONFIG.SAFE_ROUTE_BONUS : 0,
    };
  }

  /**
   * Computes an evidence-based risk profile for a candidate route using only
   * the survey stations the player has already logged.
   */
  getRouteRiskProfile(route) {
    const RISK_RANK = { UNKNOWN: 0, LOW: 1, MODERATE: 2, HIGH: 3 };
    const RANK_TO_LEVEL = ['UNKNOWN', 'LOW', 'MODERATE', 'HIGH'];
    const categories = {
      steepTerrain: 'UNKNOWN',
      waterHazards: 'UNKNOWN',
      unstableGround: 'UNKNOWN',
      vegetation: 'UNKNOWN',
    };

    const codes = Array.isArray(route?.stationCodes) ? route.stationCodes : [];
    let surveyedCount = 0;
    let maxRank = 0;

    for (const code of codes) {
      const station = this.surveyPoints.find((pt) => pt.code === code);
      if (!station || !station.completed) continue;
      surveyedCount += 1;
      for (const key of Object.keys(categories)) {
        const lvl = station.risks?.[key]?.level || 'LOW';
        const rank = RISK_RANK[lvl] || 0;
        if (rank > RISK_RANK[categories[key]]) {
          categories[key] = lvl;
        }
        if (rank > maxRank) {
          maxRank = rank;
        }
      }
    }

    return {
      surveyedCount,
      totalStations: codes.length,
      overallObserved: RANK_TO_LEVEL[maxRank],
      categories,
    };
  }

  update(dt) {
    this.time += dt;
    for (const point of this.surveyPoints) {
      if (point.completed && point.scanProgress < 1) {
        point.scanProgress = Math.min(1, point.scanProgress + dt * 2.5);
      }
    }
  }

  /** Returns terrain info (zone, elevation, walkable, inWater) at (x, y). */
  getTerrainAt(x, y) {
    return sampleIslandTerrain(x, y, this.island);
  }

  /** Returns a readable expedition zone name for HUD display based on coordinates. */
  getZoneLabel(x, y) {
    const terrain = this.getTerrainAt(x, y);
    if (terrain.zone === 'dock') return 'South Pier';
    if (terrain.zone === 'plateau' || terrain.zone === 'ramp') return 'Central Plateau';
    if (terrain.zone === 'lagoon_water' || terrain.zone === 'stone') return 'Coral Lagoon';
    if (terrain.zone === 'shallow_water' || terrain.zone === 'sand') return 'Coastal Shore';
    if (y < 245) return 'Northern Ridge';
    if (x < 520) return 'Western Grove';
    if (x > 900) return 'Eastern Basin';
    return 'Island Interior';
  }

  /**
   * Resolves player collision against world bounds, deep ocean water, plateau cliff edges,
   * trees, bushes, and rocks using sub-stepping for smooth sliding and anti-tunneling.
   */
  resolveMovement(prevX, prevY, nextX, nextY, radius, playerZ) {
    const totalDx = nextX - prevX;
    const totalDy = nextY - prevY;
    const distance = Math.hypot(totalDx, totalDy);
    const steps = Math.max(1, Math.min(4, Math.ceil(distance / 6)));

    let curX = prevX;
    let curY = prevY;
    for (let s = 1; s <= steps; s++) {
      const targetX = prevX + (totalDx * s) / steps;
      const targetY = prevY + (totalDy * s) / steps;
      const stepRes = this._resolveMovementStep(curX, curY, targetX, targetY, radius, playerZ);
      curX = stepRes.x;
      curY = stepRes.y;
    }

    const finalTerrain = this.getTerrainAt(curX, curY);
    return {
      x: curX,
      y: curY,
      groundZ: Math.max(0, finalTerrain.elevation),
      inWater: finalTerrain.inWater,
      zone: finalTerrain.zone,
    };
  }

  _resolveMovementStep(prevX, prevY, nextX, nextY, radius, playerZ) {
    let x = Math.max(radius, Math.min(this.worldWidth - radius, nextX));
    let y = Math.max(radius, Math.min(this.worldHeight - radius, nextY));

    const prevTerrain = this.getTerrainAt(prevX, prevY);
    const nextTerrain = this.getTerrainAt(x, y);

    if (!nextTerrain.walkable) {
      const tryX = this.getTerrainAt(x, prevY);
      const tryY = this.getTerrainAt(prevX, y);
      if (tryX.walkable) {
        y = prevY;
      } else if (tryY.walkable) {
        x = prevX;
      } else {
        x = prevX;
        y = prevY;
      }
    }

    // Cliff wall check: climb via ramps or by jumping high enough (playerZ >= 10)
    const afterWaterTerrain = this.getTerrainAt(x, y);
    if (
      afterWaterTerrain.elevation - prevTerrain.elevation >= 10 &&
      afterWaterTerrain.zone !== 'ramp' &&
      playerZ < 10
    ) {
      const tryX = this.getTerrainAt(x, prevY);
      const tryY = this.getTerrainAt(prevX, y);
      if (tryX.elevation - prevTerrain.elevation < 10 || tryX.zone === 'ramp') {
        y = prevY;
      } else if (tryY.elevation - prevTerrain.elevation < 10 || tryY.zone === 'ramp') {
        x = prevX;
      } else {
        x = prevX;
        y = prevY;
      }
    }

    // Circle colliders for palm trunks, bushes, and rocks
    for (const col of this._colliders) {
      if (playerZ >= col.baseZ + col.height) {
        continue;
      }
      const dx = x - col.x;
      const dy = y - col.y;
      const minDist = radius + col.r;
      const dist = Math.hypot(dx, dy);
      if (dist < minDist) {
        if (dist === 0) {
          y += minDist;
        } else {
          const push = minDist - dist;
          x += (dx / dist) * push;
          y += (dy / dist) * push;
        }
      }
    }

    // Re-clamp to world bounds and prevent circle push into deep water
    x = Math.max(radius, Math.min(this.worldWidth - radius, x));
    y = Math.max(radius, Math.min(this.worldHeight - radius, y));
    if (!this.getTerrainAt(x, y).walkable) {
      return { x: prevX, y: prevY };
    }

    return { x, y };
  }

  /** Finds the nearest survey marker within interaction range, or null. */
  getNearbySurveyPoint(px, py, maxDistance = CONFIG.INTERACT_RADIUS) {
    let closest = null;
    let bestDist = maxDistance;
    for (const point of this.surveyPoints) {
      const d = Math.hypot(px - point.x, py - point.y);
      if (d <= bestDist) {
        bestDist = d;
        closest = point;
      }
    }
    return closest;
  }

  /** Marks a survey point as surveyed and returns true if newly completed. */
  completeSurveyPoint(point) {
    if (!point || point.completed) return false;
    point.completed = true;
    point.scanProgress = 0.05;
    return true;
  }

  /** Finds the nearest unsurveyed station relative to (px, py), or null if all done. */
  getNearestUnsurveyedPoint(px, py) {
    let best = null;
    let bestDist = Infinity;
    for (const point of this.surveyPoints) {
      if (point.completed) continue;
      const dist = Math.hypot(point.x - px, point.y - py);
      if (dist < bestDist) {
        bestDist = dist;
        best = {
          point,
          distance: dist,
          angle: Math.atan2(point.y - py, point.x - px),
        };
      }
    }
    return best;
  }

  /** Renders ground layer (everything beneath props and characters). */
  renderGround(ctx) {
    renderIslandGround(ctx, this.island, this.time);
  }

  /**
   * Renders depth-sorted props (rocks, bushes, survey markers, palm trunks)
   * interleaved with the player character, followed by swaying palm canopies.
   */
  renderWorldEntities(ctx, player) {
    const drawables = [];

    for (const rock of this.island.rocks) {
      drawables.push({
        y: rock.variant === 'stepping' ? -9999 : rock.y,
        draw: () => this._drawRock(ctx, rock),
      });
    }

    for (const bush of this.island.bushes) {
      drawables.push({
        y: bush.y,
        draw: () => this._drawBush(ctx, bush),
      });
    }

    for (const sign of this.island.signposts || []) {
      drawables.push({
        y: sign.y,
        draw: () => drawSignpostProp(ctx, sign),
      });
    }

    for (const stake of this.island.hazardStakes || []) {
      drawables.push({
        y: stake.y,
        draw: () => drawHazardStakeProp(ctx, stake, this.time),
      });
    }

    for (const marker of this.surveyPoints) {
      drawables.push({
        y: marker.y,
        draw: () => this._drawSurveyMarker(ctx, marker),
      });
    }

    for (const tree of this.island.trees) {
      drawables.push({
        y: tree.y,
        draw: () => this._drawPalmTrunk(ctx, tree),
      });
    }

    drawables.push({
      y: player.y,
      draw: () => player.render(ctx),
    });

    drawables.sort((a, b) => a.y - b.y);
    for (const item of drawables) {
      item.draw();
    }

    // Canopy pass on top (fades slightly if player walks directly beneath)
    for (const tree of this.island.trees) {
      this._drawPalmCanopy(ctx, tree, player);
    }
  }

  _drawRock(ctx, rock) {
    drawRockProp(ctx, rock);
  }

  _drawBush(ctx, bush) {
    drawBushProp(ctx, bush, this.time);
  }

  _drawSurveyMarker(ctx, marker) {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.4);
    const baseY = -marker.elevation;

    ctx.save();
    ctx.translate(marker.x, marker.y + baseY);

    // Expanding radar scan wave upon completion
    if (marker.completed && marker.scanProgress > 0 && marker.scanProgress < 1) {
      const scanR = 24 + marker.scanProgress * 44;
      ctx.strokeStyle = `rgba(74, 222, 128, ${(1 - marker.scanProgress) * 0.85})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 4, scanR, scanR * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = marker.completed
      ? 'rgba(74, 222, 128, 0.55)'
      : `rgba(45, 212, 191, ${0.35 + pulse * 0.45})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 4, 22 + pulse * 6, 12 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner dashed scan arc on active unsurveyed beacons
    if (!marker.completed) {
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.ellipse(0, 4, 15, 8.5, 0, this.time * 1.8, this.time * 1.8 + Math.PI * 1.3);
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(-10, 4);
    ctx.moveTo(0, -24);
    ctx.lineTo(10, 4);
    ctx.moveTo(0, -24);
    ctx.lineTo(0, 6);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = marker.completed ? '#4ade80' : COLORS.ACCENT_TEAL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-8, -32, 16, 12, 3);
    ctx.fill();
    ctx.stroke();

    const orbY = -40 + Math.sin(this.time * 3) * 2;
    ctx.fillStyle = marker.completed ? '#4ade80' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, orbY, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = marker.completed ? '#86efac' : '#eaf6f8';
    const tag = marker.completed
      ? `${marker.code} • SURVEYED`
      : `${marker.code} • SURVEY SITE`;
    ctx.fillText(tag, 0, -52);

    ctx.restore();
  }

  _drawPalmTrunk(ctx, tree) {
    drawTreeTrunkProp(ctx, tree, this.time);
  }

  _drawPalmCanopy(ctx, tree, player) {
    drawTreeCanopyProp(ctx, tree, player, this.time);
  }
}
