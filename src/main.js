import { Game } from './core/Game.js';

/**
 * Application entry point for ISLAND SURVEY (G0649).
 */
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    console.error('Could not find #game-canvas element.');
    return;
  }

  const game = new Game(canvas);
  game.start();
});
