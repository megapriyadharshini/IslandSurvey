import { COLORS, CONFIG, GAME_STATES } from './Config.js';
import { InputHandler } from './InputHandler.js';
import { Camera } from './Camera.js';
import { Player } from '../entities/Player.js';
import { Level } from '../world/Level.js';
import { HUD } from '../ui/HUD.js';
import { SurveyMapModal } from '../ui/SurveyMapModal.js';

/**
 * Core Game controller managing the loop, state transitions, camera, modals, and active level.
 */
export class Game {
  constructor(canvas, options = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error('Game requires a valid HTMLCanvasElement.');
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Unable to acquire 2D rendering context for #game-canvas.');
    }

    this.canvas = canvas;
    this.ctx = ctx;
    this.onFatalError = typeof options.onFatalError === 'function' ? options.onFatalError : null;
    this.input = new InputHandler();
    this.hud = new HUD();
    this.modals = new SurveyMapModal();
    this.camera = new Camera();

    this.state = GAME_STATES.MENU;
    this.currentLevelNumber = 1;
    this.score = 0;
    this.elapsedTime = 0;
    this.timeRemaining = null;
    this.level = new Level(1);
    this.player = new Player(
      this.level.spawnPoint.x,
      this.level.spawnPoint.y,
      this.level.spawnPoint.elevation
    );
    this.camera.snapTo(this.player.x, this.player.y);

    this.nearbyMarker = null;
    this.activeSurveyMarker = null;
    this.toastMessage = '';
    this.toastTimer = 0;

    this._lastTimestamp = 0;
    this._rafId = null;

    this._bindUI();
    this._setState(GAME_STATES.MENU);
  }

  _bindUI() {
    this.hud.bindActions({
      onStart: () => this.startNewExpedition(),
      onOpenMap: () => this.toggleMap(),
      onToggleHelp: () => this.toggleHelp(),
      onPause: () => this.pause(),
      onResume: () => this.resume(),
      onRetry: () => this.startNewExpedition(),
      onReturnToMenu: () => this.returnToMenu(),
    });

    this.modals.bindActions({
      onCloseModal: () => this.closeActiveModal(),
      onOpenMapFromSurvey: () => this.openMap(),
      onConfirmRoute: (routeId) => this.confirmRoute(routeId),
    });
  }

  _setState(nextState) {
    this.state = nextState;
    this.hud.setState(nextState);
    if (nextState === GAME_STATES.PLAYING && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this._syncHud();
  }

  _syncHud() {
    this.hud.update({
      levelNumber: this.currentLevelNumber,
      totalLevels: CONFIG.TOTAL_LEVELS,
      completedSurveys: this.level.completedSurveys,
      totalSurveys: this.level.totalSurveys,
      surveyPoints: this.level.surveyPoints,
      regionLabel: this.level.getZoneLabel(this.player.x, this.player.y),
      score: this.score,
      timeRemaining: this.timeRemaining,
    });
  }

  startNewExpedition() {
    this.score = 0;
    this.elapsedTime = 0;
    this.loadLevel(1);
    this._setState(GAME_STATES.PLAYING);
  }

  loadLevel(levelNumber) {
    this.currentLevelNumber = levelNumber;
    this.level = new Level(levelNumber);
    this.timeRemaining = this.level.timeLimit;
    this.player = new Player(
      this.level.spawnPoint.x,
      this.level.spawnPoint.y,
      this.level.spawnPoint.elevation
    );
    this.camera.snapTo(this.player.x, this.player.y);
    this.nearbyMarker = null;
    this.activeSurveyMarker = null;
    this.toastMessage = '';
    this.toastTimer = 0;
    this.modals.reset();
  }

  openSurveyPanel(marker) {
    this.input.clear();
    this.activeSurveyMarker = marker;
    this.modals.openSurvey(
      marker,
      this.level.completedSurveys,
      this.level.totalSurveys,
      this.level.surveyPoints
    );
  }

  openMap() {
    if (this.state !== GAME_STATES.PLAYING) return;
    this.input.clear();
    const focusId = this.activeSurveyMarker ? this.activeSurveyMarker.id : null;
    this.activeSurveyMarker = null;
    this.modals.openMap(this.level, this.player, focusId);
  }

  toggleMap() {
    if (this.state !== GAME_STATES.PLAYING) return;
    if (this.modals.activeModal === 'map') {
      this.closeActiveModal();
    } else {
      this.openMap();
    }
  }

  toggleHelp() {
    if (this.state !== GAME_STATES.PLAYING) return;
    if (this.modals.activeModal === 'help') {
      this.closeActiveModal();
    } else {
      this.input.clear();
      this.modals.openHelp();
    }
  }

  closeActiveModal() {
    this.modals.close();
    this.activeSurveyMarker = null;
    this.input.clear();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  }

  confirmRoute(routeId) {
    if (!this.level.allSurveysCompleted) return;
    const result = this.level.evaluateRoute(routeId);
    if (!result.route) return;

    this.modals.close();
    this.input.clear();

    if (result.success) {
      const surveyScore = this.score;
      this.score += result.bonus;
      this.hud.showEndSummary({
        title: result.route.evaluation.title,
        reason: result.route.evaluation.summary,
        score: this.score,
        surveyScore,
        routeBonus: result.bonus,
        routeCode: result.route.code,
        completedSurveys: this.level.completedSurveys,
        totalSurveys: this.level.totalSurveys,
        elapsedTime: this.elapsedTime,
      });
      this._setState(GAME_STATES.WIN);
    } else {
      this.hud.showEndSummary({
        title: result.route.evaluation.title,
        reason: result.route.evaluation.summary,
        score: this.score,
        routeCode: result.route.code,
        completedSurveys: this.level.completedSurveys,
        totalSurveys: this.level.totalSurveys,
        elapsedTime: this.elapsedTime,
      });
      this._setState(GAME_STATES.LOSE);
    }
  }

  pause() {
    if (this.state === GAME_STATES.PLAYING) {
      this.modals.close();
      this.input.clear();
      this.hud.updatePauseStats({
        regionLabel: this.level.getZoneLabel(this.player.x, this.player.y),
        completedSurveys: this.level.completedSurveys,
        totalSurveys: this.level.totalSurveys,
        elapsedTime: this.elapsedTime,
        score: this.score,
      });
      this._setState(GAME_STATES.PAUSED);
    }
  }

  resume() {
    if (this.state === GAME_STATES.PAUSED) {
      this.input.clear();
      this._setState(GAME_STATES.PLAYING);
    }
  }

  returnToMenu() {
    this.loadLevel(1);
    this._setState(GAME_STATES.MENU);
  }

  start() {
    if (this._rafId !== null) return;
    this._lastTimestamp = performance.now();
    const tick = (timestamp) => {
      try {
        const rawDt = (timestamp - this._lastTimestamp) / 1000;
        const dt = Number.isFinite(rawDt) && rawDt >= 0 ? Math.min(rawDt, CONFIG.MAX_DELTA_TIME) : 0;
        this._lastTimestamp = timestamp;

        this.update(dt);
        this.render();

        this._rafId = requestAnimationFrame(tick);
      } catch (err) {
        this.stop();
        if (this.onFatalError) {
          this.onFatalError(err);
        } else {
          console.error('Game loop error:', err);
        }
      }
    };
    this._rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  update(dt) {
    if (this.state === GAME_STATES.MENU) {
      this.level.update(dt);
      if (this.input.wasAnyJustPressed(['Enter', 'Space'])) {
        this.startNewExpedition();
      }
    } else if (this.state === GAME_STATES.PAUSED) {
      if (this.input.wasJustPressed('Escape') || this.input.wasJustPressed('KeyP')) {
        this.resume();
      }
    } else if (this.state === GAME_STATES.PLAYING) {
      this.elapsedTime += dt;
      if (this.modals.isOpen) {
        this.level.update(dt);
        if (this.input.wasJustPressed('Escape')) {
          this.closeActiveModal();
        } else if (this.modals.activeModal === 'help') {
          if (this.input.wasJustPressed('KeyH')) {
            this.closeActiveModal();
          }
        } else if (this.modals.activeModal === 'survey') {
          if (this.input.wasJustPressed('KeyE')) {
            this.closeActiveModal();
          } else if (this.input.wasJustPressed('KeyM')) {
            this.openMap();
          } else if (this.input.wasJustPressed('ArrowLeft')) {
            this.modals.cycleSurveyStation(-1);
          } else if (this.input.wasJustPressed('ArrowRight')) {
            this.modals.cycleSurveyStation(1);
          }
        } else if (this.modals.activeModal === 'map') {
          if (this.input.wasJustPressed('KeyM')) {
            this.closeActiveModal();
          } else if (this.input.wasJustPressed('ArrowLeft')) {
            this.modals.cycleMapPin(-1);
          } else if (this.input.wasJustPressed('ArrowRight')) {
            this.modals.cycleMapPin(1);
          } else if (this.input.wasAnyJustPressed(['Digit1', 'Numpad1'])) {
            this.modals.selectRouteByIndex(0);
          } else if (this.input.wasAnyJustPressed(['Digit2', 'Numpad2'])) {
            this.modals.selectRouteByIndex(1);
          } else if (this.input.wasAnyJustPressed(['Digit3', 'Numpad3'])) {
            this.modals.selectRouteByIndex(2);
          } else if (this.input.wasJustPressed('Enter')) {
            this.modals.confirmSelectedRoute();
          }
        }
      } else {
        if (this.input.wasJustPressed('Escape') || this.input.wasJustPressed('KeyP')) {
          this.pause();
        } else if (this.input.wasJustPressed('KeyM')) {
          this.openMap();
        } else if (this.input.wasJustPressed('KeyH')) {
          this.toggleHelp();
        } else {
          this.level.update(dt);
          this.player.update(dt, this.input, this.level);
          if (this.player.justLandedHard) {
            this.camera.shake(2.5, 0.14);
          }
          this.nearbyMarker = this.level.getNearbySurveyPoint(this.player.x, this.player.y);
          this.camera.setTargetZoom(this.nearbyMarker ? 1.04 : 1);
          this.camera.follow(this.player.x, this.player.y, dt, this.player.vx, this.player.vy);

          if (this.nearbyMarker && this.input.wasJustPressed('KeyE')) {
            const newlyCompleted = this.level.completeSurveyPoint(this.nearbyMarker);
            if (newlyCompleted) {
              this.score += CONFIG.SURVEY_POINTS;
              if (this.level.allSurveysCompleted) {
                this._showToast(
                  'All 5 surveys complete! Press [M] to select the safest expedition route.',
                  4.2
                );
              } else {
                this._showToast(
                  `Logged ${this.nearbyMarker.code}: ${this.nearbyMarker.name} (+${CONFIG.SURVEY_POINTS})`
                );
              }
            }
            this.openSurveyPanel(this.nearbyMarker);
          }
        }
      }

      if (this.toastTimer > 0) {
        this.toastTimer = Math.max(0, this.toastTimer - dt);
      }
      this._syncHud();
    }

    this.input.endFrame();
  }

  _showToast(message, duration = 2.6) {
    this.toastMessage = message;
    this.toastTimer = duration;
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CONFIG.CANVAS_WIDTH, CONFIG.CANVAS_HEIGHT);

    // World space pass with camera offset and subtle zoom
    ctx.save();
    if (this.camera.zoom !== 1) {
      ctx.scale(this.camera.zoom, this.camera.zoom);
    }
    ctx.translate(-this.camera.renderX, -this.camera.renderY);
    this.level.renderGround(ctx);
    this.level.renderWorldEntities(ctx, this.player);
    ctx.restore();

    if (this.state === GAME_STATES.PLAYING && !this.modals.isOpen) {
      this._renderScreenOverlays(ctx);
    }
  }

  _renderScreenOverlays(ctx) {
    ctx.save();

    // Nearby survey marker interaction prompt
    if (this.nearbyMarker) {
      const label = this.nearbyMarker.completed
        ? `Press [E] to Review ${this.nearbyMarker.code}: ${this.nearbyMarker.name}`
        : `Press [E] to Survey ${this.nearbyMarker.code}: ${this.nearbyMarker.name}`;

      ctx.font = '600 13px "Segoe UI", sans-serif';
      const textWidth = ctx.measureText(label).width;
      const boxWidth = textWidth + 28;
      const boxX = (CONFIG.CANVAS_WIDTH - boxWidth) / 2;
      const boxY = CONFIG.CANVAS_HEIGHT - 54;

      ctx.fillStyle = 'rgba(8, 22, 33, 0.88)';
      ctx.strokeStyle = this.nearbyMarker.completed ? '#4ade80' : COLORS.ACCENT_TEAL;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxWidth, 32, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COLORS.TEXT_LIGHT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, CONFIG.CANVAS_WIDTH / 2, boxY + 16);
    } else if (this.level.allSurveysCompleted) {
      const readyLabel =
        'All 5 surveys logged! Press [M] or click Select Route to choose the safest path.';
      ctx.font = '700 13px "Segoe UI", sans-serif';
      const rw = ctx.measureText(readyLabel).width + 28;
      const rx = (CONFIG.CANVAS_WIDTH - rw) / 2;
      const ry = CONFIG.CANVAS_HEIGHT - 52;

      ctx.fillStyle = 'rgba(8, 28, 34, 0.9)';
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, 32, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#86efac';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(readyLabel, CONFIG.CANVAS_WIDTH / 2, ry + 16);
    } else {
      // Subtle bottom-left control reminder
      ctx.fillStyle = 'rgba(8, 22, 33, 0.65)';
      ctx.beginPath();
      ctx.roundRect(14, CONFIG.CANVAS_HEIGHT - 36, 415, 24, 6);
      ctx.fill();

      ctx.fillStyle = COLORS.TEXT_MUTED;
      ctx.font = '600 11.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        'Move: WASD / Arrows  |  Run: Shift  |  Jump: Space  |  Survey: E  |  Map: M',
        24,
        CONFIG.CANVAS_HEIGHT - 24
      );
    }

    // Nearest unsurveyed beacon directional compass cue
    const nearest = !this.nearbyMarker
      ? this.level.getNearestUnsurveyedPoint(this.player.x, this.player.y)
      : null;
    if (nearest && nearest.distance > CONFIG.INTERACT_RADIUS) {
      const meters = Math.max(1, Math.round(nearest.distance / 10));
      const label = `Nearest Unsurveyed: ${nearest.point.code} (${meters}m)`;
      ctx.font = '600 11.5px "Consolas", monospace';
      const lw = ctx.measureText(label).width;
      const boxW = lw + 42;
      const boxX = CONFIG.CANVAS_WIDTH - boxW - 14;
      const boxY = CONFIG.CANVAS_HEIGHT - 38;

      ctx.fillStyle = 'rgba(8, 22, 33, 0.8)';
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, 26, 7);
      ctx.fill();
      ctx.stroke();

      // Rotating direction arrow
      ctx.save();
      ctx.translate(boxX + 16, boxY + 13);
      ctx.rotate(nearest.angle);
      ctx.fillStyle = COLORS.ACCENT_AMBER;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = COLORS.TEXT_LIGHT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, boxX + 28, boxY + 13);
    }

    // Survey completion toast banner
    if (this.toastTimer > 0 && this.toastMessage) {
      const alpha = Math.min(1, this.toastTimer * 2);
      ctx.globalAlpha = alpha;
      ctx.font = '700 13px "Segoe UI", sans-serif';
      const tw = ctx.measureText(this.toastMessage).width;
      const bw = tw + 30;
      const bx = (CONFIG.CANVAS_WIDTH - bw) / 2;
      const by = 60;

      ctx.fillStyle = 'rgba(12, 32, 46, 0.92)';
      ctx.strokeStyle = COLORS.ACCENT_AMBER;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 30, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = COLORS.TEXT_LIGHT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.toastMessage, CONFIG.CANVAS_WIDTH / 2, by + 15);
    }

    ctx.restore();
  }
}
