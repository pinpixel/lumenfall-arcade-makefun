// Keyboard and mouse state. The game polls this each frame instead of reacting
// to events directly, so movement, firing and the screenshot autopilot all read
// the same shape: { moveX, moveY, firing, pointer } in field coordinates.

export class Input {
  constructor(canvas, field) {
    this.field = field;
    this.keys = new Set();
    this.pointer = null; // {x, y} in field coordinates while the mouse is over the game
    this.pointerDown = false;
    this.pressed = new Set(); // keys that went down since the last frame

    addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    addEventListener('keyup', (event) => this.keys.delete(event.code));
    addEventListener('blur', () => {
      this.keys.clear();
      this.pointerDown = false;
    });

    const toField = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((event.clientX - rect.left) / rect.width) * field.width,
        y: ((event.clientY - rect.top) / rect.height) * field.height,
      };
    };
    canvas.addEventListener('pointermove', (event) => { this.pointer = toField(event); });
    canvas.addEventListener('pointerdown', (event) => { this.pointer = toField(event); this.pointerDown = true; });
    addEventListener('pointerup', () => { this.pointerDown = false; });
    canvas.addEventListener('pointerleave', () => { this.pointer = null; });
  }

  /** Clear the one-frame key presses once the frame has read them. */
  endFrame() {
    this.pressed.clear();
  }

  get moveX() {
    let x = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) x -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) x += 1;
    return x;
  }

  get moveY() {
    let y = 0;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) y -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) y += 1;
    return y;
  }

  get firing() {
    return this.keys.has('Space') || this.pointerDown;
  }

  /** Drive the ship from scripted intent (screenshot scenes, attract mode). */
  override(intent) {
    return {
      moveX: intent.moveX ?? 0,
      moveY: intent.moveY ?? 0,
      firing: intent.firing ?? false,
      pointer: intent.pointer ?? null,
    };
  }

  read() {
    return { moveX: this.moveX, moveY: this.moveY, firing: this.firing, pointer: this.pointer };
  }
}
