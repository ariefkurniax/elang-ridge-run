// Elang Ridge Run — keyboard and mouse input.
//
// The stick is the arrow keys or WASD; W/S (or Shift/Ctrl) work the throttle;
// G is the gear, P pauses, R restarts, M mutes, 1/2/3 pick a mission on the
// title screen. The mouse steers too: hold the left button and move, or just
// click the on-screen buttons. Edge-triggered actions are drained once a
// frame so a single press never fires twice.

/** Input state for one frame: analogue stick plus one-shot actions. */
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0.5;
    this.mouseY = 0.5;
    this.mouseDown = false;
    this.mouseInside = false;
    this.actions = [];
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) {
        this.keys.add(event.key.toLowerCase());
        this.pushKeyAction(event.key.toLowerCase());
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = (event.clientX - rect.left) / rect.width;
      this.mouseY = (event.clientY - rect.top) / rect.height;
      this.mouseInside = true;
    });
    canvas.addEventListener('mousedown', (event) => {
      event.preventDefault();
      this.mouseDown = true;
      this.actions.push({ type: 'click', x: this.mouseX, y: this.mouseY });
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    canvas.addEventListener('mouseleave', () => {
      this.mouseInside = false;
    });
  }

  /** Map a fresh key press onto a one-shot action, if it is one. */
  pushKeyAction(key) {
    if (key === ' ' || key === 'enter') this.actions.push({ type: 'confirm' });
    else if (key === 'p' || key === 'escape') this.actions.push({ type: 'pause' });
    else if (key === 'r') this.actions.push({ type: 'restart' });
    else if (key === 'g') this.actions.push({ type: 'gear' });
    else if (key === 'm') this.actions.push({ type: 'mute' });
    else if (key === '1' || key === '2' || key === '3') {
      this.actions.push({ type: 'mission', index: Number(key) - 1 });
    }
  }

  /** Take and clear the queued one-shot actions. */
  takeActions() {
    const taken = this.actions;
    this.actions = [];
    return taken;
  }

  /** The analogue stick for this frame: pitch, roll and throttle inputs. */
  readStick() {
    let pitchIn = 0;
    let rollIn = 0;
    let throttleIn = 0;
    // Arrows pitch and bank; W/S (or Q/E, Shift/Ctrl) work the throttle.
    if (this.keys.has('arrowup')) pitchIn -= 1;
    if (this.keys.has('arrowdown')) pitchIn += 1;
    if (this.keys.has('arrowleft') || this.keys.has('a')) rollIn -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) rollIn += 1;
    if (this.keys.has('w') || this.keys.has('q') || this.keys.has('shift')) throttleIn += 1;
    if (this.keys.has('s') || this.keys.has('e') || this.keys.has('control')) throttleIn -= 1;
    // Mouse steering while the button is held: horizontal banks, vertical pitches.
    if (this.mouseDown && this.mouseInside) {
      rollIn += (this.mouseX - 0.5) * 2.4;
      pitchIn += (this.mouseY - 0.5) * 2.0;
    }
    const clampIn = (v) => Math.max(-1, Math.min(1, v));
    return { pitchIn: clampIn(pitchIn), rollIn: clampIn(rollIn), throttleIn: clampIn(throttleIn) };
  }
}
