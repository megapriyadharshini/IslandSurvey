# ISLAND SURVEY (G0649)

**Island Survey** is a 2D adventure game built using HTML5 Canvas, JavaScript ES6 modules, and CSS3. The game focuses on island exploration, environmental hazard assessment, surveying important locations, and selecting the safest expedition route.

The current playable scope focuses on Level 1, with Level 2 planned for future development.

## 1. Project Overview

The player takes the role of an explorer who must investigate different locations across a tropical island. The main goal is to complete all survey stations, understand environmental risks, and choose a safe route to reach the final destination.

The project uses native JavaScript ES6 modules and does not require external libraries.

## 2. Game Objectives

The main objectives are:

- Start the expedition from South Pier Landing (S1).
- Explore the tropical island environment.
- Visit and inspect all five survey stations (S1–S5).
- Press **E** to interact with survey stations.
- Read the environmental information and risk details.
- Complete all five surveys to unlock route selection.
- Select the safest expedition route.
- Reach North Horizon Overlook (S5) and complete the mission.

### Scoring System

| Activity | Points |
|---|---:|
| Complete each survey station | +100 |
| Complete all five surveys | 500 |
| Select the safe route | +250 |
| **Expected winning score** | **750** |

## 3. Game Controls

| Key | Action |
|---|---|
| W / A / S / D | Move the explorer |
| Arrow Keys | Move the explorer |
| Shift | Run |
| Space | Jump |
| E | Inspect survey station |
| M | Open island map |
| Esc / P | Pause or resume the game |
| Mouse | Interact with menu and map options |

## 4. Main Features

- **Tropical Island Environment:** Explore an island with water, sand, grass, trees, rocks, and environmental details.
- **Animated Explorer:** Control an explorer character with movement, running, jumping, and gravity.
- **Smooth Camera:** Camera movement follows the player through the island environment.
- **Survey Stations:** Inspect five survey locations and view their environmental information.
- **Environmental Risk Assessment:** Understand the risks associated with different expedition routes.
- **Interactive Island Map:** View the island and select an expedition route.
- **Route Selection:** Evaluate route safety before completing the mission.
- **Game HUD:** Track survey progress and score.
- **Game Screens:** Includes menu, pause, win, and lose screens.

## 5. Technologies Used

- **HTML5** – Provides the game structure.
- **HTML5 Canvas 2D API** – Renders the game world and characters.
- **JavaScript ES6+** – Handles game logic, movement, interactions, and game states.
- **CSS3** – Provides styling and responsive user interface layouts.
- **Python Built-in HTTP Server** – Runs the game locally during development.

## 6. Project Folder Structure

```text
IslandSurvey/
│
├── index.html
├── README.md
│
├── assets/
│   └── README.md
│
├── styles/
│   └── main.css
│
└── src/
    ├── main.js
    │
    ├── core/
    │   ├── Camera.js
    │   ├── Config.js
    │   ├── Game.js
    │   └── InputHandler.js
    │
    ├── entities/
    │   └── Player.js
    │
    ├── world/
    │   ├── IslandTerrain.js
    │   └── Level.js
    │
    └── ui/
        ├── HUD