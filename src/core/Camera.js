import { CONFIG } from './Config.js';

/**
 * Smooth 2D viewport camera that tracks a target within world boundaries.
 */
export class Camera {
  constructor(
    viewWidth = CONFIG.CANVAS_WIDTH,
    viewHeight = CONFIG.CANVAS_HEIGHT,
    worldWidth = CONFIG.WORLD_WIDTH,
    worldHeight = CONFIG.WORLD_HEIGHT
  ) {
    this.viewWidth = viewWidth;
    this.viewHeight = viewHeight;
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.x = 0;
    this.y = 0;
    this.smoothing = 9;
  }

  /** Instantly centers the camera on (targetX, targetY), clamped to world bounds. */
  snapTo(targetX, targetY) {
    this.x = this._clampX(targetX - this.viewWidth / 2);
    this.y = this._clampY(targetY - this.viewHeight / 2);
  }

  /** Smoothly interpolates toward (targetX, targetY). */
  follow(targetX, targetY, dt) {
    const desiredX = this._clampX(targetX - this.viewWidth / 2);
    const desiredY = this._clampY(targetY - this.viewHeight / 2);
    const factor = 1 - Math.exp(-this.smoothing * dt);

    this.x += (desiredX - this.x) * factor;
    this.y += (desiredY - this.y) * factor;
  }

  _clampX(value) {
    return Math.max(0, Math.min(this.worldWidth - this.viewWidth, value));
  }

  _clampY(value) {
    return Math.max(0, Math.min(this.worldHeight - this.viewHeight, value));
  }
}
