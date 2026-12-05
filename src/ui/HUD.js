import { GAME_STATES } from '../core/Config.js';

/**
 * Manages DOM-based HUD values and menu/pause/win/lose screen visibility.
 */
export class HUD {
  constructor() {
    this.hudRoot = document.getElementById('hud');
    this.levelEl = document.getElementById('hud-level');
    this.regionEl = document.getElementById('hud-region');
    this.surveysPillEl = document.getElementById('hud-surveys-pill');
    this.surveysEl = document.getElementById('hud-surveys');
    this.surveysBarEl = document.getElementById('hud-surveys-bar');
    this.stationPipsEl = document.getElementById('hud-station-pips');
    this.timerPillEl = document.getElementById('hud-timer-pill');
    this.timerEl = document.getElementById('hud-timer');
    this.scoreEl = document.getElementById('hud-score');
    this.scoreDeltaEl = document.getElementById('hud-score-delta');
    this._lastScore = 0;
    this._deltaTimer = null;

    this.screens = {
      [GAME_STATES.MENU]: document.getElementById('screen-menu'),
      [GAME_STATES.PAUSED]: document.getElementById('screen-pause'),
      [GAME_STATES.WIN]: document.getElementById('screen-win'),
      [GAME_STATES.LOSE]: document.getElementById('screen-lose'),
    };

    this.winTitleEl = document.getElementById('win-title');
    this.winRouteEl = document.getElementById('win-route');
    this.winSurveysEl = document.getElementById('win-surveys');
    this.winTimeEl = document.getElementById('win-time');
    this.winRatingEl = document.getElementById('win-rating');
    this.winReasonEl = document.getElementById('win-reason');
    this.winSummaryEl = document.getElementById('win-summary');

    this.loseTitleEl = document.getElementById('lose-title');
    this.loseRouteEl = document.getElementById('lose-route');
    this.loseSurveysEl = document.getElementById('lose-surveys');
    this.loseTimeEl = document.getElementById('lose-time');
    this.loseStatusEl = document.getElementById('lose-status');
    this.loseSummaryEl = document.getElementById('lose-summary');
    this.loseScoreEl = document.getElementById('lose-score');

    this.pauseZoneEl = document.getElementById('pause-zone');
    this.pauseSurveysEl = document.getElementById('pause-surveys');
    this.pauseTimeEl = document.getElementById('pause-time');
    this.pauseScoreEl = document.getElementById('pause-score');

    this.buttons = {
      start: document.getElementById('btn-start'),
      map: document.getElementById('btn-map'),
      help: document.getElementById('btn-help'),
      pause: document.getElementById('btn-pause'),
      resume: document.getElementById('btn-resume'),
      pauseRetry: document.getElementById('btn-pause-retry'),
      restart: document.getElementById('btn-restart'),
      winReplay: document.getElementById('btn-win-replay'),
      winMenu: document.getElementById('btn-win-menu'),
      loseRetry: document.getElementById('btn-lose-retry'),
      loseMenu: document.getElementById('btn-lose-menu'),
    };
  }

  bindActions({ onStart, onOpenMap, onToggleHelp, onPause, onResume, onRetry, onReturnToMenu }) {
    this.buttons.start?.addEventListener('click', onStart);
    this.buttons.map?.addEventListener('click', onOpenMap);
    this.buttons.help?.addEventListener('click', onToggleHelp);
    this.buttons.pause?.addEventListener('click', onPause);
    this.buttons.resume?.addEventListener('click', onResume);
    this.buttons.pauseRetry?.addEventListener('click', onRetry);
    this.buttons.restart?.addEventListener('click', onReturnToMenu);
    this.buttons.winReplay?.addEventListener('click', onRetry);
    this.buttons.winMenu?.addEventListener('click', onReturnToMenu);
    this.buttons.loseRetry?.addEventListener('click', onRetry);
    this.buttons.loseMenu?.addEventListener('click', onReturnToMenu);
  }

  setState(state) {
    const showHud = state === GAME_STATES.PLAYING || state === GAME_STATES.PAUSED;
    this.hudRoot?.classList.toggle('hidden', !showHud);

    Object.entries(this.screens).forEach(([screenState, element]) => {
      element?.classList.toggle('hidden', screenState !== state);
    });
  }

  update({
    levelNumber,
    totalLevels,
    completedSurveys,
    totalSurveys,
    surveyPoints,
    regionLabel,
    score,
    timeRemaining,
  }) {
    if (this.levelEl) this.levelEl.textContent = `${levelNumber} / ${totalLevels}`;
    if (this.regionEl && regionLabel) this.regionEl.textContent = regionLabel;
    if (this.surveysEl) this.surveysEl.textContent = `${completedSurveys} / ${totalSurveys}`;
    if (this.scoreEl) this.scoreEl.textContent = String(score);

    if (score > this._lastScore && this.scoreDeltaEl) {
      const diff = score - this._lastScore;
      this.scoreDeltaEl.textContent = `+${diff}`;
      this.scoreDeltaEl.classList.remove('hidden');
      this.scoreDeltaEl.style.animation = 'none';
      void this.scoreDeltaEl.offsetWidth;
      this.scoreDeltaEl.style.animation = '';
      clearTimeout(this._deltaTimer);
      this._deltaTimer = setTimeout(() => {
        this.scoreDeltaEl?.classList.add('hidden');
      }, 1450);
    }
    this._lastScore = score;

    if (this.stationPipsEl && Array.isArray(surveyPoints)) {
      const signature = surveyPoints.map((p) => `${p.code}:${p.completed ? 1 : 0}`).join('|');
      if (this.stationPipsEl.dataset.sig !== signature) {
        this.stationPipsEl.dataset.sig = signature;
        this.stationPipsEl.innerHTML = surveyPoints
          .map(
            (p) =>
              `<span class="hud-pip ${p.completed ? 'done' : ''}" title="${p.code}: ${p.name} (${p.completed ? 'Surveyed' : 'Pending'})">${p.code}</span>`
          )
          .join('');
      }
    }

    const pct = totalSurveys > 0 ? Math.round((completedSurveys / totalSurveys) * 100) : 0;
    if (this.surveysBarEl) this.surveysBarEl.style.width = `${pct}%`;

    const allDone = totalSurveys > 0 && completedSurveys === totalSurveys;
    this.surveysPillEl?.classList.toggle('is-complete', allDone);
    this.buttons.map?.classList.toggle('hud-btn-pulse', allDone);
    if (this.buttons.map) {
      this.buttons.map.textContent = allDone ? 'Select Route [M]' : 'Map [M]';
    }

    const hasTimer = typeof timeRemaining === 'number';
    this.timerPillEl?.classList.toggle('hidden', !hasTimer);
    if (hasTimer && this.timerEl) {
      const clamped = Math.max(0, Math.ceil(timeRemaining));
      const mins = String(Math.floor(clamped / 60)).padStart(2, '0');
      const secs = String(clamped % 60).padStart(2, '0');
      this.timerEl.textContent = `${mins}:${secs}`;
    }
  }

  _formatDuration(seconds) {
    const clamped = Math.max(0, Math.round(seconds || 0));
    const mins = String(Math.floor(clamped / 60)).padStart(2, '0');
    const secs = String(clamped % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }

  updatePauseStats({ regionLabel, completedSurveys, totalSurveys, elapsedTime, score }) {
    if (this.pauseZoneEl) this.pauseZoneEl.textContent = regionLabel || 'Island';
    if (this.pauseSurveysEl) this.pauseSurveysEl.textContent = `${completedSurveys} / ${totalSurveys}`;
    if (this.pauseTimeEl) this.pauseTimeEl.textContent = this._formatDuration(elapsedTime);
    if (this.pauseScoreEl) this.pauseScoreEl.textContent = String(score ?? 0);
  }

  showEndSummary({
    title,
    reason,
    score,
    surveyScore = 0,
    routeBonus = 0,
    routeCode = '',
    completedSurveys = 5,
    totalSurveys = 5,
    elapsedTime = 0,
  }) {
    if (title) {
      if (this.winTitleEl) this.winTitleEl.textContent = title;
      if (this.loseTitleEl) this.loseTitleEl.textContent = title;
    }
    const formattedTime = this._formatDuration(elapsedTime);
    const surveyRatio = `${completedSurveys} / ${totalSurveys}`;

    if (this.winRouteEl) this.winRouteEl.textContent = routeCode || 'Route A';
    if (this.winSurveysEl) this.winSurveysEl.textContent = surveyRatio;
    if (this.winTimeEl) this.winTimeEl.textContent = formattedTime;
    if (this.winRatingEl) {
      this.winRatingEl.textContent = elapsedTime <= 90 ? 'S-Rank' : elapsedTime <= 150 ? 'A-Rank' : 'Verified';
    }
    if (this.winReasonEl) this.winReasonEl.textContent = reason || '';
    if (this.winSummaryEl) {
      this.winSummaryEl.textContent = `Surveys: +${surveyScore}  |  Safe Route Bonus: +${routeBonus}  |  Final Score: ${score}`;
    }

    if (this.loseRouteEl) this.loseRouteEl.textContent = routeCode || 'Hazardous';
    if (this.loseSurveysEl) this.loseSurveysEl.textContent = surveyRatio;
    if (this.loseTimeEl) this.loseTimeEl.textContent = formattedTime;
    if (this.loseStatusEl) this.loseStatusEl.textContent = 'Hazard Abort';
    if (reason && this.loseSummaryEl) {
      this.loseSummaryEl.textContent = reason;
    }
    if (this.loseScoreEl) this.loseScoreEl.textContent = `Survey Score Earned: ${score}`;
  }
}
