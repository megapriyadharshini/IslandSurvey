/**
 * Central configuration and shared constants for ISLAND SURVEY (G0649).
 */
export const CONFIG = Object.freeze({
  CANVAS_WIDTH: 960,
  CANVAS_HEIGHT: 540,
  WORLD_WIDTH: 1440,
  WORLD_HEIGHT: 864,
  TILE_SIZE: 48,
  MAX_DELTA_TIME: 0.05, // Clamp dt (seconds) to avoid large physics jumps on tab switch
  TOTAL_LEVELS: 2,
  LEVEL_2_TIME_LIMIT: 120, // Seconds (implemented in Level 2 step)

  // Explorer movement & jump physics
  PLAYER_WALK_SPEED: 175,
  PLAYER_RUN_SPEED: 285,
  PLAYER_ACCEL: 16,
  PLAYER_DECEL: 14,
  PLAYER_JUMP_VELOCITY: 390,
  PLAYER_GRAVITY: 1080,
  COYOTE_TIME: 0.085,
  JUMP_BUFFER_TIME: 0.1,
  INTERACT_RADIUS: 68,

  // Scoring
  SURVEY_POINTS: 100,
  SAFE_ROUTE_BONUS: 250,
});

export const GAME_STATES = Object.freeze({
  MENU: 'MENU',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  WIN: 'WIN',
  LOSE: 'LOSE',
});

export const COLORS = Object.freeze({
  OCEAN_DEEP: '#0a2e47',
  OCEAN_MID: '#10496b',
  OCEAN_SHALLOW: '#1c7c94',
  WATER_FOAM: 'rgba(226, 250, 255, 0.55)',
  SAND_LIGHT: '#ebd7a7',
  SAND: '#dec48a',
  SAND_WET: '#c6aa72',
  GRASS_LIGHT: '#5ca35d',
  GRASS: '#468a4d',
  GRASS_DARK: '#346d3d',
  PLATEAU_GRASS: '#66ad62',
  CLIFF_EDGE: '#7d6b52',
  ROCK_LIGHT: '#9aa7ad',
  ROCK_MID: '#717f87',
  ROCK_DARK: '#4b575e',
  TRUNK_LIGHT: '#9c6e46',
  TRUNK_DARK: '#6b472b',
  LEAF_LIGHT: '#66bb55',
  LEAF_MID: '#40943f',
  LEAF_DARK: '#276a2e',
  GRID_LINE: 'rgba(255, 255, 255, 0.04)',
  TEXT_LIGHT: '#eaf6f8',
  TEXT_MUTED: '#94b4be',
  ACCENT_TEAL: '#2dd4bf',
  ACCENT_AMBER: '#f59e0b',
});
