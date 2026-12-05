/**
 * Tracks keyboard input state and exposes simple action queries.
 */
export class InputHandler {
  constructor() {
    this.keys = new Set();
    this._justPressed = new Set();

    this._onKeyDown = (event) => {
      const code = event.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        event.preventDefault();
      }
      if (event.repeat) {
        this.keys.add(code);
        return;
      }
      if (!this.keys.has(code)) {
        this._justPressed.add(code);
      }
      this.keys.add(code);
    };

    this._onKeyUp = (event) => {
      this.keys.delete(event.code);
    };

    this._onBlur = () => {
      this.keys.clear();
      this._justPressed.clear();
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  /** Returns true while the given key code is held down. */
  isDown(code) {
    return this.keys.has(code);
  }

  /** Returns true only on the frame the key was first pressed. */
  wasJustPressed(code) {
    return this._justPressed.has(code);
  }

  /** Returns true if any key in the provided list was pressed this frame. */
  wasAnyJustPressed(codes) {
    return codes.some((code) => this._justPressed.has(code));
  }

  /** Clears one-frame press flags at the end of each update tick. */
  endFrame() {
    this._justPressed.clear();
  }

  /** Clears all held and single-frame keys (e.g. when opening a modal or pausing). */
  clear() {
    this.keys.clear();
    this._justPressed.clear();
  }

  destroy() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
