// Cendrawasih Sky Courier — keyboard + mouse input.
// Keyboard flies the plane; the mouse owns the menus and buttons.
// The state object is read every physics step, so holding a key is
// a continuous control input, not a one-off event.

export class Input {
  constructor(document, window) {
    this.keys = new Set();
    this.document = document;
    this.onFirstGesture = null;
    this.onPauseKey = null;
    this.onRestartKey = null;
    this.onMuteKey = null;

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      if (this.onFirstGesture) this.onFirstGesture();
      if (event.code === 'KeyP' && this.onPauseKey) this.onPauseKey();
      if (event.code === 'KeyR' && this.onRestartKey) this.onRestartKey();
      if (event.code === 'KeyM' && this.onMuteKey) this.onMuteKey();
      // Keep the page from scrolling on game keys.
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerdown', () => {
      if (this.onFirstGesture) this.onFirstGesture();
    });
  }

  get pitch() {
    // W / Up = nose up (+1), S / Down = nose down (-1).
    let value = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) value += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) value -= 1;
    return value;
  }

  get roll() {
    // D / Right = bank right (+1), A / Left = bank left (-1).
    let value = 0;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) value += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) value -= 1;
    return value;
  }

  get throttleUp() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  get throttleDown() {
    return this.keys.has('ControlLeft') || this.keys.has('ControlRight');
  }

  get brake() {
    return this.keys.has('Space');
  }

  // Wire a DOM button to a handler by id. Missing ids are ignored so a
  // button can be added to the page later without breaking the game.
  bindButton(id, handler) {
    const button = this.document.getElementById(id);
    if (button) button.addEventListener('click', handler);
  }
}
