export type GameInputAction =
  | 'left'
  | 'right'
  | 'down'
  | 'brakePress'
  | 'brakeRelease'
  | 'item'
  | 'ability'
  | 'pause'
  | 'jumpPress'
  | 'jumpRelease'
  | 'boostPress'
  | 'boostRelease';

export interface GamepadInputSink {
  push(...actions: GameInputAction[]): void;
  setBoost(source: string, active: boolean): void;
  setBrake?(source: string, active: boolean): void;
  setSteerAxis?(value: number): void;
}

interface PadSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  boost: boolean;
  item: boolean;
  ability: boolean;
  pause: boolean;
}

const STICK_DEADZONE = 0.48;
const TRIGGER_THRESHOLD = 0.35;

export class GamepadController {
  private prev = new Map<number, PadSnapshot>();
  private connectedIndices = new Set<number>();

  constructor() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('gamepadconnected', (e) => {
        this.connectedIndices.add(e.gamepad.index);
      });
      window.addEventListener('gamepaddisconnected', (e) => {
        this.connectedIndices.delete(e.gamepad.index);
        this.prev.delete(e.gamepad.index);
      });
    }
  }

  hasConnectedPad(): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return false;
    }
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (pad && pad.connected) return true;
    }
    return false;
  }

  poll(sink: GamepadInputSink, enabled: boolean): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;

      const axisX = pad.axes[0] ?? 0;
      const axisY = pad.axes[1] ?? 0;
      const btn = (idx: number): boolean => Boolean(pad.buttons[idx]?.pressed);
      const triggerVal = (idx: number): number => pad.buttons[idx]?.value ?? (btn(idx) ? 1 : 0);

      const cur: PadSnapshot = {
        left: btn(14) || axisX < -STICK_DEADZONE,
        right: btn(15) || axisX > STICK_DEADZONE,
        up: btn(12) || axisY < -STICK_DEADZONE,
        down: btn(13) || axisY > STICK_DEADZONE,
        jump: btn(0) || btn(12) || axisY < -STICK_DEADZONE,
        boost: btn(1) || btn(2) || btn(5) || triggerVal(7) > TRIGGER_THRESHOLD,
        item: btn(3) || triggerVal(6) > TRIGGER_THRESHOLD,
        ability: btn(4),
        pause: btn(9)
      };

      const old = this.prev.get(pad.index);
      this.prev.set(pad.index, cur);

      if (!enabled) {
        if (old?.boost) sink.setBoost(`pad:${pad.index}`, false);
        if (old?.down) sink.push('brakeRelease');
        if (old?.jump) sink.push('jumpRelease');
        sink.setSteerAxis?.(0);
        continue;
      }

      const dpadAxis = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
      const analogX = Math.abs(axisX) > 0.14 ? Math.max(-1, Math.min(1, axisX)) : 0;
      sink.setSteerAxis?.(dpadAxis !== 0 ? dpadAxis : analogX);

      if (!old) continue;

      if (cur.left && !old.left) sink.push('left');
      if (cur.right && !old.right) sink.push('right');
      if (cur.down && !old.down) {
        sink.push('down', 'brakePress');
      } else if (!cur.down && old.down) {
        sink.push('brakeRelease');
      }
      if (cur.item && !old.item) sink.push('item');
      if (cur.ability && !old.ability) sink.push('ability');
      if (cur.pause && !old.pause) sink.push('pause');

      if (cur.jump && !old.jump) sink.push('jumpPress');
      else if (!cur.jump && old.jump) sink.push('jumpRelease');

      if (cur.boost !== old.boost) {
        sink.setBoost(`pad:${pad.index}`, cur.boost);
      }
    }
  }

  rumble(durationMs: number, weakMagnitude = 0.45, strongMagnitude = 0.65): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      const actuator = (pad as Gamepad & {
        vibrationActuator?: {
          playEffect?: (
            type: string,
            params: {
              startDelay: number;
              duration: number;
              weakMagnitude: number;
              strongMagnitude: number;
            }
          ) => Promise<string>;
        };
      }).vibrationActuator;
      if (actuator && typeof actuator.playEffect === 'function') {
        actuator
          .playEffect('dual-rumble', {
            startDelay: 0,
            duration: Math.max(15, Math.min(500, durationMs)),
            weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
            strongMagnitude: Math.max(0, Math.min(1, strongMagnitude))
          })
          .catch(() => {});
      }
    }
  }
}

export const gamepadController = new GamepadController();
