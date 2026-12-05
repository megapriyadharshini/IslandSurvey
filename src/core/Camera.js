import { CONFIG } from './Config.js';

/**
 * Smooth 2D viewport camera that tracks a target with velocity look-ahead,
 * gentle zoom support, and decaying impact shake within world boundaries.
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

    // Velocity-based look-ahead state
    this.lookAheadX = 0;
    this.lookAheadY = 0;
    this.lookAheadFactor = 0.22;
    this.maxLookAhead = 68;

    // Subtle zoom and shake state
    this.zoom = 1;
    this.targetZoom = 1;
    this._shakeTime = 0;
    this._shakeDuration = 0;
    this._shakeIntensity = 0;
    this._shakeOffsetX = 0;
    this._shakeOffsetY = 0;
  }

  /** Instantly centers the camera on (targetX, targetY), clamped to world bounds. */
  snapTo(targetX, targetY) {
    this.lookAheadX = 0;
    this.lookAheadY = 0;
    this.zoom = 1;
    this.targetZoom = 1;
    this._shakeTime = 0;
    this._shakeOffsetX = 0;
    this._shakeOffsetY = 0;
    this.x = this._clampX(targetX - this.viewWidth / 2);
    this.y = this._clampY(targetY - this.viewHeight / 2);
  }

  /** Triggers a brief camera shake effect (e.g., hard landing or hazard pulse). */
  shake(intensity = 4, duration = 0.18) {
    if (intensity <= 0 || duration <= 0) return;
    this._shakeIntensity = Math.max(this._shakeIntensity, intensity);
    this._shakeDuration = Math.max(this._shakeDuration, duration);
    this._shakeTime = this._shakeDuration;
  }

  /** Sets desired zoom level (clamped to a comfortable range). */
  setTargetZoom(zoom) {
    this.targetZoom = Math.max(0.95, Math.min(1.12, zoom));
  }

  /** Smoothly interpolates toward (targetX, targetY) with optional velocity look-ahead. */
  follow(targetX, targetY, dt, vx = 0, vy = 0) {
    const desiredAheadX = Math.max(-this.maxLookAhead, Math.min(this.maxLookAhead, vx * this.lookAheadFactor));
    const desiredAheadY = Math.max(-this.maxLookAhead, Math.min(this.maxLookAhead, vy * this.lookAheadFactor));
    const aheadBlend = 1 - Math.exp(-5.5 * dt);
    this.lookAheadX += (desiredAheadX - this.lookAheadX) * aheadBlend;
    this.lookAheadY += (desiredAheadY - this.lookAheadY) * aheadBlend;

    const zoomBlend = 1 - Math.exp(-6 * dt);
    this.zoom += (this.targetZoom - this.zoom) * zoomBlend;

    const effectiveViewW = this.viewWidth / this.zoom;
    const effectiveViewH = this.viewHeight / this.zoom;
    const focusX = targetX + this.lookAheadX;
    const focusY = targetY + this.lookAheadY;

    const desiredX = this._clampX(focusX - effectiveViewW / 2, effectiveViewW);
    const desiredY = this._clampY(focusY - effectiveViewH / 2, effectiveViewH);
    const factor = 1 - Math.exp(-this.smoothing * dt);

    this.x += (desiredX - this.x) * factor;
    this.y += (desiredY - this.y) * factor;

    this._updateShake(dt);
  }

  _updateShake(dt) {
    if (this._shakeTime <= 0) {
      this._shakeOffsetX = 0;
      this._shakeOffsetY = 0;
      this._shakeIntensity = 0;
      this._shakeDuration = 0;
      return;
    }

    this._shakeTime = Math.max(0, this._shakeTime - dt);
    const decay = this._shakeDuration > 0 ? this._shakeTime / this._shakeDuration : 0;
    const mag = this._shakeIntensity * decay;
    this._shakeOffsetX = (Math.random() * 2 - 1) * mag;
    this._shakeOffsetY = (Math.random() * 2 - 1) * mag;
  }

  get renderX() {
    return Math.round(this.x + this._shakeOffsetX);
  }

  get renderY() {
    return Math.round(this.y + this._shakeOffsetY);
  }

  _clampX(value, viewW = this.viewWidth) {
    return Math.max(0, Math.min(Math.max(0, this.worldWidth - viewW), value));
  }

  _clampY(value, viewH = this.viewHeight) {
    return Math.max(0, Math.min(Math.max(0, this.worldHeight - viewH), value));
  }
}
