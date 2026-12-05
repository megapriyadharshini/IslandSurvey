# ISLAND SURVEY (G0649)

A 2D HTML5 Canvas, ES6 JavaScript, and CSS3 adventure game focused on island exploration, environmental hazard assessment, and safest expedition route selection across two playable levels.

## Project Architecture

```text
IslandSurvey/
├── index.html              # Main HTML5 entry point (Canvas, HUD, Menu/Pause/Win/Lose overlays)
├── README.md               # Architecture overview and run instructions
├── styles/
│   └── main.css            # Responsive 16:9 viewport, HUD, and overlay UI styling
├── assets/
│   └── README.md           # Placeholder guide for optional sprites and audio
└── src/
    ├── main.js             # App entry point; boots the Game instance
    ├── core/
    │   ├── Camera.js       # Smooth 2D viewport camera clamped to world bounds
    │   ├── Config.js       # Shared constants, canvas dimensions, game states, palette
    │   ├── Game.js         # Main loop (requestAnimationFrame), state machine, level manager
    │   └── InputHandler.js # Keyboard state & single-frame key press detection
    ├── entities/
    │   └── Player.js       # Animated explorer with backpack, movement, jumping & particles
    ├── world/
    │   ├── IslandTerrain.js # Tropical island contours, water, plateau, props & survey sites
    │   └── Level.js        # Level terrain queries, collision resolution & depth-sorted rendering
    └── ui/
        ├── HUD.js          # DOM HUD, progress bar & Menu/Pause/Win/Lose screen controller
        └── SurveyMapModal.js # Survey info panel, interactive island map & route selector
```

## How to Run Locally

Because the project uses native ES6 modules (`<script type="module">`), open it through a **local web server** rather than double-clicking `index.html` (`file://`).

### Option 1: VS Code Live Server (Beginner-Friendly)
1. Open the `IslandSurvey` folder in VS Code.
2. Install the **Live Server** extension (by Ritwick Dey).
3. Right-click `index.html` and select **Open with Live Server**.

### Option 2: Python Built-in Server
Run this command inside the `IslandSurvey` folder:
```bash
python -m http.server 8000
```
Then open `http://localhost:8000` in your browser.


## Game Features

- Tropical island environment.
- Animated explorer character.
- Player movement and jumping.
- Smooth camera movement.
- Island terrain and obstacles.
- Survey information panel.
- Interactive island map and route selection.
- Game HUD and pause menu.
- Win and lose screens.

## Technologies Used

- HTML5
- CSS3
- JavaScript ES6
- HTML5 Canvas

