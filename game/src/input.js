// Harbor Cup Soccer — input: keyboard movement, sprint, pass and shoot,
// plus mouse clicks that pass to a teammate or shoot at a spot.
// The game reads this state once per frame; keys are edge-triggered through
// the `pressed` set, which the main loop clears after each update.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.up = false;
    this.down = false;
    this.left = false;
    this.right = false;
    this.sprint = false;
    this.shootHeld = false;
    this.pressed = new Set();
    this.click = null; // { x, y } in canvas pixels, consumed by the game
    this.anyGesture = false;

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.anyGesture = true;
      switch (event.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.up = true;
          event.preventDefault();
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.down = true;
          event.preventDefault();
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.left = true;
          event.preventDefault();
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.right = true;
          event.preventDefault();
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.sprint = true;
          break;
        case 'Space':
        case 'KeyJ':
          this.pressed.add('pass');
          event.preventDefault();
          break;
        case 'KeyK':
        case 'KeyL':
          this.pressed.add('shoot');
          this.shootHeld = true;
          break;
        case 'KeyR':
          this.pressed.add('restart');
          break;
        case 'KeyM':
          this.pressed.add('mute');
          break;
        case 'Enter':
          this.pressed.add('start');
          break;
        default:
          break;
      }
    });

    window.addEventListener('keyup', (event) => {
      switch (event.code) {
        case 'KeyW':
        case 'ArrowUp':
          this.up = false;
          break;
        case 'KeyS':
        case 'ArrowDown':
          this.down = false;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          this.left = false;
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.right = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.sprint = false;
          break;
        case 'KeyK':
        case 'KeyL':
          this.shootHeld = false;
          break;
        default:
          break;
      }
    });

    canvas.addEventListener('pointerdown', (event) => {
      this.anyGesture = true;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      this.click = {
        x: (event.clientX - rect.left) * scaleX,
        y: (event.clientY - rect.top) * scaleY,
      };
    });

    window.addEventListener('blur', () => {
      this.up = false;
      this.down = false;
      this.left = false;
      this.right = false;
      this.sprint = false;
      this.shootHeld = false;
    });
  }

  // The movement direction the player is holding, as a unit vector (or zero).
  moveVector() {
    const x = (this.right ? 1 : 0) - (this.left ? 1 : 0);
    const y = (this.down ? 1 : 0) - (this.up ? 1 : 0);
    if (x === 0 && y === 0) return { x: 0, y: 0 };
    const length = Math.hypot(x, y);
    return { x: x / length, y: y / length };
  }

  // True while the player is holding a shoot key: the game charges the shot.
  get chargingShot() {
    return this.shootHeld;
  }

  // Called by the main loop after each update: edge-triggered keys live one frame.
  endFrame() {
    this.pressed.clear();
  }
}
