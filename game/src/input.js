// Keyboard and mouse state. The world reads a plain input object each step, so
// the screenshot autopilot can hand in its own object in the same shape.

export class Input {
  constructor(canvas, toWorld) {
    this.keys = new Set();
    this.buyQueue = []; // 'engine' | 'plating' | 'scanner', from the 1/2/3 keys
    this.click = null; // {x, y} in view units, consumed by main
    this.toWorld = toWorld;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat && (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3')) {
        this.buyQueue.push(event.code.slice(-1));
      }
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => this.keys.clear());

    canvas.addEventListener('pointerdown', (event) => {
      const rect = canvas.getBoundingClientRect();
      const vx = ((event.clientX - rect.left) / rect.width) * canvas.width;
      const vy = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.click = { x: vx, y: vy };
    });
  }

  get startPressed() {
    return this.keys.has('Enter') || this.keys.has('Space');
  }

  get restartPressed() {
    return this.keys.has('KeyR');
  }

  /** Queued upgrade purchases ('1' | '2' | '3'), drained by the caller. */
  takeBuys() {
    const buys = this.buyQueue;
    this.buyQueue = [];
    return buys;
  }

  /** The held controls as the world's step wants them. */
  read() {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    return {
      turn: (left ? -1 : 0) + (right ? 1 : 0),
      thrust: this.keys.has('KeyW') || this.keys.has('ArrowUp'),
      boost: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
      brake: this.keys.has('KeyS') || this.keys.has('ArrowDown'),
      scan: this.keys.has('KeyE') || this.keys.has('Space')
    };
  }
}
