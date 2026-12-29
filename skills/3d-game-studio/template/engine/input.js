// Keyboard, mouse, gamepad and touch as the same few actions.
import { V } from './tools.js';
const KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'run', ShiftRight: 'run', KeyE: 'use', KeyF: 'use', KeyQ: 'alt', ControlLeft: 'dash', KeyR: 'reset', KeyJ: 'attack', KeyK: 'alt' };
const PAD = ['jump', 'dash', 'attack', 'use', 'alt', 'run', 'alt', 'attack', null, 'pause'];
export class Input {
  constructor(el, robot) {
    this.el = el; this.robot = robot; this.keys = new Set(); this.press = new Set(); this.held = new Set(); this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this.mouse = { x: 0, y: 0 }; this.active = false; this.padWas = []; this.speed = 1; this.bot = {};
    this.touch = matchMedia('(pointer: coarse)').matches && !robot;
    if (robot) return;
    addEventListener('keydown', (e) => { if (!this.active) return; const a = KEYS[e.code]; if (!a) return; if (!e.metaKey && !e.altKey) e.preventDefault(); if (!e.repeat) this.press.add(a); this.keys.add(a); });
    addEventListener('keyup', (e) => this.keys.delete(KEYS[e.code]));
    addEventListener('blur', () => this.keys.clear());
    el.addEventListener('mousedown', (e) => { if (!this.active || this.touch) return; if (this.lock && document.pointerLockElement !== el) return this.grab(); const a = e.button === 2 ? 'alt' : 'attack'; this.press.add(a); this.keys.add(a); });
    addEventListener('mouseup', (e) => this.keys.delete(e.button === 2 ? 'alt' : 'attack'));
    addEventListener('contextmenu', (e) => { if (this.active) e.preventDefault(); });
    addEventListener('mousemove', (e) => { if (document.pointerLockElement === el) { this.mouse.x += Math.max(-150, Math.min(150, e.movementX)); this.mouse.y += Math.max(-150, Math.min(150, e.movementY)); } });
  }
  grab() { if (this.lock && !this.touch && !this.robot) this.el.requestPointerLock?.()?.catch?.(() => {}); }
  /** Two thumbs: left half moves, right half looks, buttons for the rest. */
  pads(buttons) {
    if (!this.touch || this.box) return;
    const box = (this.box = document.createElement('div')); box.id = 'touch'; box.innerHTML = '<div class="stick"><i></i></div>' + buttons.map(([a, t]) => `<button data-a="${a}">${t}</button>`).join('');
    document.body.append(box);
    const stick = box.querySelector('.stick'), knob = stick.firstChild; let L = null, R = null; this.stick = { x: 0, y: 0 };
    const start = (e) => { for (const t of e.changedTouches) { const b = t.target.closest('button'); if (b) { this.press.add(b.dataset.a); this.held.add(b.dataset.a); b.dataset.t = t.identifier; } else if (t.clientX < innerWidth * 0.45 && !L) { L = { id: t.identifier, x: t.clientX, y: t.clientY }; stick.style.cssText = `left:${t.clientX}px;top:${t.clientY}px;opacity:1`; } else if (!R) R = { id: t.identifier, x: t.clientX, y: t.clientY }; } e.preventDefault(); };
    const go = (e) => { for (const t of e.changedTouches) { if (L?.id === t.identifier) { let x = (t.clientX - L.x) / 52, y = (t.clientY - L.y) / 52; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } this.stick = { x, y: -y }; knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; } else if (R?.id === t.identifier) { this.mouse.x += (t.clientX - R.x) * 2.2; this.mouse.y += (t.clientY - R.y) * 2.2; R.x = t.clientX; R.y = t.clientY; } } e.preventDefault(); };
    const end = (e) => { for (const t of e.changedTouches) { if (L?.id === t.identifier) { L = null; this.stick = { x: 0, y: 0 }; knob.style.transform = ''; stick.style.opacity = 0; } if (R?.id === t.identifier) R = null; box.querySelectorAll('button').forEach((b) => { if (b.dataset.t === String(t.identifier)) { this.held.delete(b.dataset.a); delete b.dataset.t; } }); } };
    box.addEventListener('touchstart', start, { passive: false }); box.addEventListener('touchmove', go, { passive: false }); box.addEventListener('touchend', end); box.addEventListener('touchcancel', end);
  }
  read(dt) {
    const m = this.move, k = this.keys, on = (a) => +(k.has(a) || this.held.has(a));
    if (this.robot) { Object.assign(m, { x: this.bot.x || 0, y: this.bot.y || 0 }); this.look.x = this.look.y = 0; for (const a of this.bot.press || []) this.press.add(a); this.held = new Set(this.bot.hold || []); this.bot = {}; return; }
    m.x = on('right') - on('left') + (this.stick?.x || 0); m.y = on('up') - on('down') + (this.stick?.y || 0);
    this.look.x = this.mouse.x * 0.0024 * this.speed; this.look.y = this.mouse.y * 0.0024 * this.speed; this.mouse.x = this.mouse.y = 0;
    const g = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected && p.mapping === 'standard');
    if (g) {
      const dead = (x) => (Math.abs(x) < 0.16 ? 0 : x);
      m.x += dead(g.axes[0]); m.y -= dead(g.axes[1]); this.look.x += dead(g.axes[2]) * 2.8 * dt * this.speed; this.look.y += dead(g.axes[3]) * 1.9 * dt * this.speed;
      this.gas = g.buttons[7].value - g.buttons[6].value;
      PAD.forEach((a, i) => { const d = g.buttons[i]?.pressed; if (a && d && !this.padWas[i]) { this.press.add(a); if (a === 'pause') this.onPause?.(); } if (a && d !== this.padWas[i]) d ? this.held.add(a) : this.held.delete(a); this.padWas[i] = d; });
    } else this.gas = 0;
    const d = Math.hypot(m.x, m.y); if (d > 1) { m.x /= d; m.y /= d; }
  }
  /** True once for each press. */
  hit(a) { return this.press.delete(a); }
  down(a) { return this.keys.has(a) || this.held.has(a); }
  done() { this.press.clear(); }
}
export { V };
