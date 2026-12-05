import { COLORS, CONFIG } from '../core/Config.js';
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

  /**
   * Resolves player collision against world bounds, deep ocean water, plateau cliff edges,
   * trees, bushes, and rocks. Low obstacles can be jumped over when playerZ >= baseZ + height.
   */
  resolveMovement(prevX, prevY, nextX, nextY, radius, playerZ) {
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
      afterWaterTerrain.elevation - prevTerrain.elevation >= 14 &&
      playerZ < 10
    ) {
      const tryX = this.getTerrainAt(x, prevY);
      const tryY = this.getTerrainAt(prevX, y);
      if (tryX.elevation - prevTerrain.elevation < 14) {
        y = prevY;
      } else if (tryY.elevation - prevTerrain.elevation < 14) {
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

    const finalTerrain = this.getTerrainAt(x, y);
    return {
      x,
      y,
      groundZ: Math.max(0, finalTerrain.elevation),
      inWater: finalTerrain.inWater,
      zone: finalTerrain.zone,
    };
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
    ctx.save();
    ctx.translate(rock.x, rock.y);

    if (rock.variant === 'stepping') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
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

    ctx.fillStyle = COLORS.ROCK_LIGHT;
    ctx.beginPath();
    ctx.ellipse(-r * 0.25, -r * 0.4, r * 0.3, r * 0.16, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawBush(ctx, bush) {
    const sway = Math.sin(this.time * 2 + bush.seed) * 1.4;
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
      ctx.fillStyle = '#fb7185';
      for (const [fx, fy] of [
        [-r * 0.38, -6],
        [r * 0.32, -9],
        [2, -r * 0.62],
      ]) {
        ctx.beginPath();
        ctx.arc(fx + sway * 0.5, fy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  _drawSurveyMarker(ctx, marker) {
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.4);
    const baseY = -marker.elevation;

    ctx.save();
    ctx.translate(marker.x, marker.y + baseY);

    ctx.strokeStyle = marker.completed
      ? 'rgba(74, 222, 128, 0.55)'
      : `rgba(45, 212, 191, ${0.35 + pulse * 0.45})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 4, 22 + pulse * 6, 12 + pulse * 3, 0, 0, Math.PI * 2);
    ctx.stroke();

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
    const s = tree.scale;
    const sway = Math.sin(this.time * 1.6 + tree.seed) * 3;
    const topX = tree.lean * 45 * s + sway;
    const topY = -66 * s;

    ctx.save();
    ctx.translate(tree.x, tree.y);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(14 * s, 4, 24 * s, 10 * s, 0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.TRUNK_DARK;
    ctx.lineWidth = 11 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(topX * 0.45, topY * 0.5, topX, topY);
    ctx.stroke();

    ctx.strokeStyle = COLORS.TRUNK_LIGHT;
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(-1, -1);
    ctx.quadraticCurveTo(topX * 0.45 - 1, topY * 0.5, topX - 1, topY);
    ctx.stroke();

    ctx.restore();
  }

  _drawPalmCanopy(ctx, tree, player) {
    const s = tree.scale;
    const sway = Math.sin(this.time * 1.6 + tree.seed) * 3;
    const topX = tree.x + tree.lean * 45 * s + sway;
    const topY = tree.y - 66 * s;

    const distToPlayer = Math.hypot(player.x - topX, player.y - topY);
    const alpha = distToPlayer < 46 * s ? 0.55 : 1;

    ctx.save();
    ctx.translate(topX, topY);
    ctx.globalAlpha = alpha;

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

    const frondCount = 6;
    for (let i = 0; i < frondCount; i++) {
      const baseAngle = (i / frondCount) * Math.PI * 2 + tree.seed * 0.3;
      const frondSway = Math.sin(this.time * 2.1 + tree.seed + i) * 0.08;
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
}
