import { Game } from './core/Game.js';

/**
 * Displays a user-facing recovery banner when initialization or runtime fails.
 */
function showFatalError(message) {
  const banner = document.getElementById('runtime-error-banner');
  const msgEl = document.getElementById('runtime-error-message');
  const reloadBtn = document.getElementById('btn-error-reload');

  if (msgEl) {
    msgEl.textContent = message;
  }
  if (reloadBtn && !reloadBtn.dataset.bound) {
    reloadBtn.dataset.bound = 'true';
    reloadBtn.addEventListener('click', () => window.location.reload());
  }
  if (banner) {
    banner.classList.remove('hidden');
  }
}

/**
 * Application entry point for ISLAND SURVEY (G0649).
 */
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    const msg = 'Could not find #game-canvas element.';
    console.error(msg);
    showFatalError(msg);
    return;
  }

  let game = null;
  const handleError = (err) => {
    const detail = err instanceof Error ? err.message : String(err || 'Unknown runtime error');
    console.error('Island Survey error:', err);
    if (game) {
      game.stop();
    }
    showFatalError(`An error interrupted the expedition: ${detail}`);
  };

  window.addEventListener('error', (event) => {
    if (event.error) {
      handleError(event.error);
    }
  });
  window.addEventListener('unhandledrejection', (event) => {
    handleError(event.reason);
  });

  try {
    game = new Game(canvas, { onFatalError: handleError });
    game.start();
  } catch (err) {
    handleError(err);
  }
});
