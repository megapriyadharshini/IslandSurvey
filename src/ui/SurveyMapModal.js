import { COLORS, CONFIG } from '../core/Config.js';

const RISK_CLASS = {
  LOW: 'risk-low',
  MODERATE: 'risk-moderate',
  HIGH: 'risk-high',
  UNKNOWN: 'risk-unknown',
};

/**
 * Manages the Survey Information Panel (#modal-survey) and the
 * Interactive Island Map & Route Selection modal (#modal-map).
 */
export class SurveyMapModal {
  constructor() {
    // Survey panel elements
    this.surveyModal = document.getElementById('modal-survey');
    this.surveyCodeBadge = document.getElementById('survey-code-badge');
    this.surveyRegionText = document.getElementById('survey-region-text');
    this.surveyElevText = document.getElementById('survey-elev-text');
    this.surveyCoordsText = document.getElementById('survey-coords-text');
    this.surveyTitle = document.getElementById('survey-modal-title');
    this.surveyTerrainType = document.getElementById('survey-terrain-type');
    this.surveyRiskBadge = document.getElementById('survey-risk-badge');
    this.surveySummaryText = document.getElementById('survey-summary-text');
    this.surveyRouteHint = document.getElementById('survey-route-hint');
    this.surveyProgressNote = document.getElementById('survey-progress-note');

    this.riskEls = {
      steepTerrain: {
        level: document.getElementById('risk-steep-level'),
        bar: document.getElementById('risk-steep-bar'),
        detail: document.getElementById('risk-steep-detail'),
      },
      waterHazards: {
        level: document.getElementById('risk-water-level'),
        bar: document.getElementById('risk-water-bar'),
        detail: document.getElementById('risk-water-detail'),
      },
      unstableGround: {
        level: document.getElementById('risk-ground-level'),
        bar: document.getElementById('risk-ground-bar'),
        detail: document.getElementById('risk-ground-detail'),
      },
      vegetation: {
        level: document.getElementById('risk-veg-level'),
        bar: document.getElementById('risk-veg-bar'),
        detail: document.getElementById('risk-veg-detail'),
      },
    };

    this.btnSurveyClose = document.getElementById('btn-survey-close');
    this.btnSurveyOpenMap = document.getElementById('btn-survey-open-map');
    this.btnSurveyPrev = document.getElementById('btn-survey-prev');
    this.btnSurveyNext = document.getElementById('btn-survey-next');
    this.helpModal = document.getElementById('modal-help');
    this.btnHelpClose = document.getElementById('btn-help-close');

    // Interactive map elements
    this.mapModal = document.getElementById('modal-map');
    this.mapCanvas = document.getElementById('island-map-canvas');
    this.mapCtx = this.mapCanvas ? this.mapCanvas.getContext('2d') : null;
    this.mapSurveyStatus = document.getElementById('map-survey-status');
    this.btnMapClose = document.getElementById('btn-map-close');

    this.inspectorTitle = document.getElementById('inspector-title');
    this.inspectorRisk = document.getElementById('inspector-risk');
    this.inspectorBody = document.getElementById('inspector-body');

    this.routesLockBadge = document.getElementById('routes-lock-badge');
    this.routeListEl = document.getElementById('route-list');
    this.routeRiskCellsEl = document.getElementById('route-risk-cells');
    this.btnConfirmRoute = document.getElementById('btn-confirm-route');

    this.activeModal = null; // null | 'survey' | 'map'
    this.selectedPinId = null;
    this.hoveredPinId = null;
    this.selectedRouteId = null;
    this.hoveredRouteId = null;
    this._latestLevel = null;
    this._latestPlayer = null;
    this._activeSurveyPoints = [];
    this._activeSurveyId = null;
    this._surveyCompletedCount = 0;
    this._surveyTotalCount = 0;
    this._onConfirmRoute = null;
  }

  bindActions({ onCloseModal, onOpenMapFromSurvey, onConfirmRoute }) {
    this._onConfirmRoute = onConfirmRoute;

    this.btnSurveyClose?.addEventListener('click', onCloseModal);
    this.btnSurveyOpenMap?.addEventListener('click', onOpenMapFromSurvey);
    this.btnSurveyPrev?.addEventListener('click', () => this.cycleSurveyStation(-1));
    this.btnSurveyNext?.addEventListener('click', () => this.cycleSurveyStation(1));
    this.btnMapClose?.addEventListener('click', onCloseModal);
    this.btnHelpClose?.addEventListener('click', onCloseModal);

    this.mapCanvas?.addEventListener('click', (event) => this._handleMapClick(event));
    this.mapCanvas?.addEventListener('mousemove', (event) => this._handleMapHover(event));
    this.mapCanvas?.addEventListener('mouseleave', () => {
      if (this.hoveredPinId !== null) {
        this.hoveredPinId = null;
        if (this.mapCanvas) this.mapCanvas.style.cursor = 'pointer';
        if (this._latestLevel && this.activeModal === 'map') {
          this._drawMiniMap(this._latestLevel, this._latestPlayer);
        }
      }
    });
    this.routeListEl?.addEventListener('click', (event) => this._handleRouteClick(event));
    this.routeListEl?.addEventListener('mouseover', (event) => {
      const btn = event.target.closest('.route-option[data-route-id]');
      const nextId = btn ? btn.dataset.routeId : null;
      if (nextId !== this.hoveredRouteId) {
        this.hoveredRouteId = nextId;
        if (this._latestLevel && this.activeModal === 'map') {
          this._drawMiniMap(this._latestLevel, this._latestPlayer);
        }
      }
    });
    this.routeListEl?.addEventListener('mouseleave', () => {
      if (this.hoveredRouteId !== null) {
        this.hoveredRouteId = null;
        if (this._latestLevel && this.activeModal === 'map') {
          this._drawMiniMap(this._latestLevel, this._latestPlayer);
        }
      }
    });
    this.btnConfirmRoute?.addEventListener('click', () => {
      if (this._latestLevel?.allSurveysCompleted && this.selectedRouteId && this._onConfirmRoute) {
        this._onConfirmRoute(this.selectedRouteId);
      }
    });
  }

  _handleRouteClick(event) {
    const button = event.target.closest('.route-option[data-route-id]');
    if (!button || button.disabled) return;
    const routeId = button.dataset.routeId;
    if (!routeId) return;

    this.selectedRouteId = routeId;
    this._refreshMapUI();
  }

  get isOpen() {
    return this.activeModal !== null;
  }

  openSurvey(marker, completedCount, totalCount, surveyPoints = null) {
    this.activeModal = 'survey';
    this.surveyModal.classList.remove('hidden');
    this.mapModal.classList.add('hidden');

    if (Array.isArray(surveyPoints)) {
      this._activeSurveyPoints = surveyPoints;
    }
    this._activeSurveyId = marker.id;
    this._surveyCompletedCount = completedCount;
    this._surveyTotalCount = totalCount;

    this.surveyCodeBadge.textContent = marker.code;
    this.surveyRegionText.textContent = marker.region;
    this.surveyElevText.textContent = `Elev: ${marker.elevation}m`;
    if (this.surveyCoordsText) {
      this.surveyCoordsText.textContent = `Coord: (${Math.round(marker.x)}, ${Math.round(marker.y)})`;
    }
    this.surveyTitle.textContent = marker.name;
    this.surveyTerrainType.textContent = marker.terrainType;

    this._applyRiskTag(this.surveyRiskBadge, marker.overallRisk, `${marker.overallRisk} RISK`);
    this.surveySummaryText.textContent = marker.summary;
    this.surveyRouteHint.textContent = marker.routeHint;
    this.surveyProgressNote.textContent = `Surveys Logged: ${completedCount} / ${totalCount}`;

    for (const [key, refs] of Object.entries(this.riskEls)) {
      const data = marker.risks[key];
      this._applyRiskTag(refs.level, data.level, data.level);
      if (refs.bar) {
        refs.bar.classList.remove('risk-low', 'risk-moderate', 'risk-high');
        refs.bar.classList.add(RISK_CLASS[data.level] || 'risk-low');
      }
      refs.detail.textContent = data.detail;
    }

    const completedList = this._activeSurveyPoints.filter((p) => p.completed);
    const canCycle = completedList.length > 1;
    if (this.btnSurveyPrev) this.btnSurveyPrev.disabled = !canCycle;
    if (this.btnSurveyNext) this.btnSurveyNext.disabled = !canCycle;
  }

  cycleSurveyStation(step) {
    const completedList = this._activeSurveyPoints.filter((p) => p.completed);
    if (completedList.length <= 1) return;
    const currentIdx = Math.max(0, completedList.findIndex((p) => p.id === this._activeSurveyId));
    const nextIdx = (currentIdx + step + completedList.length) % completedList.length;
    this.openSurvey(
      completedList[nextIdx],
      this._surveyCompletedCount,
      this._surveyTotalCount,
      this._activeSurveyPoints
    );
  }

  openMap(level, player, focusPinId = null) {
    this.activeModal = 'map';
    this._latestLevel = level;
    this._latestPlayer = player;
    this.surveyModal?.classList.add('hidden');
    this.helpModal?.classList.add('hidden');
    this.mapModal?.classList.remove('hidden');

    if (focusPinId) {
      this.selectedPinId = focusPinId;
    } else if (!this.selectedPinId) {
      const firstDone = level.surveyPoints.find((p) => p.completed);
      this.selectedPinId = firstDone ? firstDone.id : level.surveyPoints[0]?.id || null;
    }

    this._refreshMapUI();
  }

  openHelp() {
    this.activeModal = 'help';
    this.surveyModal?.classList.add('hidden');
    this.mapModal?.classList.add('hidden');
    this.helpModal?.classList.remove('hidden');
  }

  cycleMapPin(step) {
    const level = this._latestLevel;
    if (!level || !level.surveyPoints.length) return;
    const pts = level.surveyPoints;
    const idx = Math.max(0, pts.findIndex((p) => p.id === this.selectedPinId));
    const next = pts[(idx + step + pts.length) % pts.length];
    this.selectedPinId = next.id;
    this._refreshMapUI();
  }

  selectRouteByIndex(index) {
    const level = this._latestLevel;
    if (!level || index < 0 || index >= level.routes.length) return;
    this.selectedRouteId = level.routes[index].id;
    this._refreshMapUI();
  }

  confirmSelectedRoute() {
    if (this._latestLevel?.allSurveysCompleted && this.selectedRouteId && this._onConfirmRoute) {
      this._onConfirmRoute(this.selectedRouteId);
      return true;
    }
    return false;
  }

  close() {
    this.activeModal = null;
    this.surveyModal?.classList.add('hidden');
    this.mapModal?.classList.add('hidden');
    this.helpModal?.classList.add('hidden');
  }

  reset() {
    this.close();
    this.selectedPinId = null;
    this.hoveredPinId = null;
    this.selectedRouteId = null;
    this.hoveredRouteId = null;
  }

  _applyRiskTag(el, level, text) {
    el.textContent = text;
    el.classList.remove('risk-low', 'risk-moderate', 'risk-high');
    el.classList.add(RISK_CLASS[level] || 'risk-low');
  }

  _refreshMapUI() {
    const level = this._latestLevel;
    const player = this._latestPlayer;
    if (!level) return;

    const done = level.completedSurveys;
    const total = level.totalSurveys;
    this.mapSurveyStatus.textContent = `${done} / ${total} Surveys Completed`;

    // Lock / unlock badge
    this.routesLockBadge.textContent = level.allSurveysCompleted
      ? 'Unlocked'
      : `Locked (${done}/${total})`;
    this.routesLockBadge.classList.toggle('unlocked', level.allSurveysCompleted);

    this._renderInspector(level);
    this._renderRouteOptions(level);
    this._drawMiniMap(level, player);
  }

  _renderInspector(level) {
    const marker = level.surveyPoints.find((p) => p.id === this.selectedPinId);
    if (!marker) {
      this.inspectorTitle.textContent = 'Select a Survey Pin';
      this.inspectorRisk.classList.add('hidden');
      this.inspectorBody.textContent =
        'Click any survey marker (S1–S5) on the island map to review environmental risk notes.';
      return;
    }

    this.inspectorTitle.textContent = `${marker.code}: ${marker.name}`;
    if (!marker.completed) {
      this.inspectorRisk.classList.add('hidden');
      this.inspectorBody.textContent = `Not yet surveyed. Explore ${marker.region} and press [E] near beacon ${marker.code} to collect environmental hazard data.`;
      return;
    }

    this.inspectorRisk.classList.remove('hidden');
    this._applyRiskTag(this.inspectorRisk, marker.overallRisk, `${marker.overallRisk} RISK`);

    const r = marker.risks;
    this.inspectorBody.innerHTML =
      `<strong>${marker.terrainType}</strong> — ${marker.summary}<br>` +
      `<span style="color:#eaf6f8">Steep:</span> ${r.steepTerrain.level} &nbsp;|&nbsp; ` +
      `<span style="color:#eaf6f8">Water:</span> ${r.waterHazards.level} &nbsp;|&nbsp; ` +
      `<span style="color:#eaf6f8">Ground:</span> ${r.unstableGround.level} &nbsp;|&nbsp; ` +
      `<span style="color:#eaf6f8">Veg:</span> ${r.vegetation.level}`;
  }

  _renderRouteOptions(level) {
    const unlocked = level.allSurveysCompleted;
    this.routeListEl.innerHTML = '';
    const doneByCode = new Map(level.surveyPoints.map((pt) => [pt.code, pt.completed]));

    for (const route of level.routes) {
      const isSelected = this.selectedRouteId === route.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = isSelected ? 'route-option selected' : 'route-option';
      btn.dataset.routeId = route.id;
      btn.setAttribute('aria-pressed', String(isSelected));

      const chipsHtml = (route.stationCodes || [])
        .map((code) => {
          const isDone = doneByCode.get(code);
          return `<span class="route-station-chip ${isDone ? 'done' : 'todo'}">${code} ${isDone ? '✓' : '○'}</span>`;
        })
        .join('');

      btn.innerHTML = `
        <div class="route-option-top">
          <span class="route-name-wrap">
            <span class="route-radio" aria-hidden="true"></span>
            <span>${route.code}: ${route.name}</span>
          </span>
          <span class="route-station-chips">${chipsHtml}</span>
        </div>
        <div class="route-option-desc">${route.description}</div>
      `;

      this.routeListEl.appendChild(btn);
    }

    const selectedRoute = level.routes.find((r) => r.id === this.selectedRouteId);
    this._renderRouteRiskSummary(level, selectedRoute);

    if (!unlocked) {
      this.btnConfirmRoute.disabled = true;
      this.btnConfirmRoute.textContent = `Complete All ${level.totalSurveys} Surveys First (${level.completedSurveys}/${level.totalSurveys})`;
    } else if (!selectedRoute) {
      this.btnConfirmRoute.disabled = true;
      this.btnConfirmRoute.textContent = 'Select Route A, B, or C Above';
    } else {
      this.btnConfirmRoute.disabled = false;
      this.btnConfirmRoute.textContent = `Confirm & Depart: ${selectedRoute.code}`;
    }
  }

  _renderRouteRiskSummary(level, selectedRoute) {
    if (!this.routeRiskCellsEl) return;
    if (!selectedRoute) {
      this.routeRiskCellsEl.textContent = 'Select a route above to compare logged terrain, water, ground, and vegetation risks.';
      return;
    }
    const profile = level.getRouteRiskProfile(selectedRoute);
    const labels = [
      ['Steep', profile.categories.steepTerrain],
      ['Water', profile.categories.waterHazards],
      ['Ground', profile.categories.unstableGround],
      ['Veg', profile.categories.vegetation],
    ];
    this.routeRiskCellsEl.innerHTML = labels
      .map(
        ([name, lvl]) =>
          `<span class="risk-chip ${RISK_CLASS[lvl] || 'risk-unknown'}">${name}: ${lvl}</span>`
      )
      .join('');
  }

  _findPinNearMouse(event) {
    const level = this._latestLevel;
    if (!level || !this.mapCanvas) return null;

    const rect = this.mapCanvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const scaleX = this.mapCanvas.width / rect.width;
    const scaleY = this.mapCanvas.height / rect.height;
    const mx = (event.clientX - rect.left) * scaleX;
    const my = (event.clientY - rect.top) * scaleY;

    const mapScaleX = this.mapCanvas.width / CONFIG.WORLD_WIDTH;
    const mapScaleY = this.mapCanvas.height / CONFIG.WORLD_HEIGHT;

    let match = null;
    let bestDist = 20;
    for (const marker of level.surveyPoints) {
      const px = marker.x * mapScaleX;
      const py = marker.y * mapScaleY;
      const dist = Math.hypot(mx - px, my - py);
      if (dist <= bestDist) {
        bestDist = dist;
        match = marker;
      }
    }
    return match;
  }

  _handleMapHover(event) {
    const hovered = this._findPinNearMouse(event);
    const nextId = hovered ? hovered.id : null;
    if (nextId !== this.hoveredPinId) {
      this.hoveredPinId = nextId;
      if (this.mapCanvas) {
        this.mapCanvas.style.cursor = hovered ? 'pointer' : 'default';
      }
      if (this._latestLevel && this.activeModal === 'map') {
        this._drawMiniMap(this._latestLevel, this._latestPlayer);
      }
    }
  }

  _handleMapClick(event) {
    const clicked = this._findPinNearMouse(event);
    if (clicked) {
      this.selectedPinId = clicked.id;
      this._refreshMapUI();
    }
  }

  _drawMiniMap(level, player) {
    const ctx = this.mapCtx;
    if (!ctx || !this.mapCanvas) return;
    const w = this.mapCanvas.width;
    const h = this.mapCanvas.height;
    const sx = w / CONFIG.WORLD_WIDTH;
    const sy = h / CONFIG.WORLD_HEIGHT;

    ctx.clearRect(0, 0, w, h);

    // Ocean backdrop
    ctx.fillStyle = COLORS.OCEAN_DEEP;
    ctx.fillRect(0, 0, w, h);

    const drawPoly = (points, fill, stroke = null) => {
      ctx.beginPath();
      ctx.moveTo(points[0].x * sx, points[0].y * sy);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x * sx, points[i].y * sy);
      }
      ctx.closePath();
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    };

    const { contours, dock } = level.island;
    drawPoly(contours.shallowWater, COLORS.OCEAN_SHALLOW);
    drawPoly(contours.drySand, COLORS.SAND);
    drawPoly(contours.grassOuter, COLORS.GRASS);
    drawPoly(contours.lagoonWater, '#2596ad');
    drawPoly(contours.plateauBase, COLORS.CLIFF_EDGE);
    drawPoly(contours.plateauTop, COLORS.PLATEAU_GRASS);

    // Dock
    ctx.fillStyle = '#9a6b42';
    ctx.fillRect(dock.x * sx, dock.y * sy, dock.width * sx, dock.height * sy);

    // Expedition routes (draw unselected first, then hovered, then selected on top)
    const activeRouteId = this.selectedRouteId || this.hoveredRouteId;
    const orderedRoutes = [...level.routes].sort((a, b) => {
      if (a.id === this.selectedRouteId) return 1;
      if (b.id === this.selectedRouteId) return -1;
      if (a.id === this.hoveredRouteId) return 1;
      if (b.id === this.hoveredRouteId) return -1;
      return 0;
    });

    for (const route of orderedRoutes) {
      const isSelected = this.selectedRouteId === route.id;
      const isPreviewed = !isSelected && activeRouteId === route.id;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const traceRoute = () => {
        ctx.beginPath();
        route.waypoints.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x * sx, pt.y * sy);
          else ctx.lineTo(pt.x * sx, pt.y * sy);
        });
      };

      if (isSelected || isPreviewed) {
        // Outer glow halo
        ctx.strokeStyle = route.color;
        ctx.globalAlpha = isSelected ? 0.28 : 0.2;
        ctx.lineWidth = isSelected ? 8 : 6;
        traceRoute();
        ctx.stroke();

        // Crisp solid highlighted path
        ctx.globalAlpha = isSelected ? 1 : 0.85;
        ctx.lineWidth = isSelected ? 3.2 : 2.4;
        ctx.setLineDash(isSelected ? [] : [6, 4]);
        traceRoute();
        ctx.stroke();

        // Waypoint nodes & directional chevrons along highlighted path
        ctx.fillStyle = route.color;
        ctx.setLineDash([]);
        for (let i = 0; i < route.waypoints.length; i++) {
          const pt = route.waypoints[i];
          ctx.beginPath();
          ctx.arc(pt.x * sx, pt.y * sy, isSelected ? 3.2 : 2.5, 0, Math.PI * 2);
          ctx.fill();
          if (isSelected && i < route.waypoints.length - 1) {
            const nxt = route.waypoints[i + 1];
            const mx = ((pt.x + nxt.x) * 0.5) * sx;
            const my = ((pt.y + nxt.y) * 0.5) * sy;
            const ang = Math.atan2((nxt.y - pt.y) * sy, (nxt.x - pt.x) * sx);
            ctx.save();
            ctx.translate(mx, my);
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.moveTo(4.5, 0);
            ctx.lineTo(-3, -3.5);
            ctx.lineTo(-3, 3.5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
        }
      } else {
        ctx.strokeStyle = route.color;
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        traceRoute();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Survey pins
    let hoveredMarker = null;
    for (const marker of level.surveyPoints) {
      const mx = marker.x * sx;
      const my = marker.y * sy;
      const isSelected = this.selectedPinId === marker.id;
      const isHovered = this.hoveredPinId === marker.id;
      if (isHovered) hoveredMarker = marker;

      ctx.save();
      if (isSelected || isHovered) {
        ctx.strokeStyle = isSelected ? '#ffffff' : 'rgba(45, 212, 191, 0.9)';
        ctx.lineWidth = isSelected ? 2 : 1.6;
        ctx.beginPath();
        ctx.arc(mx, my, isSelected ? 12 : 11, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = marker.completed ? '#4ade80' : '#f59e0b';
      ctx.strokeStyle = '#08131b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(mx, my, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#08131b';
      ctx.font = '700 8.5px "Consolas", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(marker.code, mx, my + 0.5);
      ctx.restore();
    }

    // Live explorer position & heading cone
    if (player) {
      const px = player.x * sx;
      const py = player.y * sy;
      const angle = typeof player.facingAngle === 'number' ? player.facingAngle : Math.PI / 2;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(15, -6);
      ctx.lineTo(15, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = COLORS.ACCENT_TEAL;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Cartographic Compass Rose (top-right) & Scale Bar (bottom-left)
    this._drawMapCartography(ctx, w, h);

    // Hover pin tooltip
    if (hoveredMarker) {
      const hx = Math.max(72, Math.min(w - 72, hoveredMarker.x * sx));
      const hy = Math.max(24, hoveredMarker.y * sy - 16);
      const tip = `${hoveredMarker.code}: ${hoveredMarker.name}`;
      ctx.save();
      ctx.font = '600 10px "Segoe UI", sans-serif';
      const tw = ctx.measureText(tip).width + 14;
      ctx.fillStyle = 'rgba(8, 19, 27, 0.92)';
      ctx.strokeStyle = COLORS.ACCENT_TEAL;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(hx - tw / 2, hy - 18, tw, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = COLORS.TEXT_LIGHT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tip, hx, hy - 9);
      ctx.restore();
    }
  }

  _drawMapCartography(ctx, w, h) {
    ctx.save();
    // Compass rose
    const cx = w - 24;
    const cy = 24;
    ctx.fillStyle = 'rgba(8, 19, 27, 0.72)';
    ctx.strokeStyle = 'rgba(116, 198, 212, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = COLORS.ACCENT_TEAL;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx - 3.5, cy);
    ctx.lineTo(cx + 3.5, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = COLORS.TEXT_MUTED;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 11);
    ctx.lineTo(cx - 3.5, cy);
    ctx.lineTo(cx + 3.5, cy);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = COLORS.TEXT_LIGHT;
    ctx.font = '700 7.5px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, cy - 19);

    // Scale bar (bottom-left)
    const bx = 12;
    const by = h - 14;
    const barW = 46;
    ctx.strokeStyle = 'rgba(234, 246, 248, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bx, by - 4);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + barW, by);
    ctx.lineTo(bx + barW, by - 4);
    ctx.stroke();
    ctx.fillStyle = COLORS.TEXT_MUTED;
    ctx.font = '600 8px "Consolas", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('150m', bx + 2, by - 7);
    ctx.restore();
  }
}
