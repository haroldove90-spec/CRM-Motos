import { NotificationPriority } from '../types/crm';

const SOUND_PREF_KEY = 'qromotos_notif_sound_enabled';

let sharedAudioCtx: AudioContext | null = null;
let unlockRegistered = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

/**
 * Desbloquea el AudioContext en el primer gesto del usuario para cumplir con
 * las políticas de autoplay de navegadores modernos y PWA móviles.
 */
export function registerAudioUnlock(): void {
  if (unlockRegistered || typeof window === 'undefined') return;
  unlockRegistered = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

export function getNotificationSoundPreference(): boolean {
  try {
    const saved = window.localStorage.getItem(SOUND_PREF_KEY);
    if (saved === null) return true;
    return saved === 'true';
  } catch {
    return true;
  }
}

export function saveNotificationSoundPreference(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage quota errors
  }
}

function scheduleTone(
  ctx: AudioContext,
  frequency: number,
  startOffsetSec: number,
  durationSec: number,
  volume: number,
  type: OscillatorType = 'sine'
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Reproduce un beep/tono limpio mediante Web Audio API (sin depender de archivos MP3).
 * - normal: acorde suave de 2 tonos (A5 -> C#6)
 * - alta: doble beep nítido (E6 -> E6)
 * - urgente: triple beep de atención prioritaria (G6 -> E6 -> G6)
 */
export function playNotificationBeep(priority: NotificationPriority = 'normal'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const trigger = () => {
    try {
      if (priority === 'urgente') {
        scheduleTone(ctx, 1567.98, 0.0, 0.13, 0.22, 'triangle');
        scheduleTone(ctx, 1318.51, 0.16, 0.13, 0.22, 'triangle');
        scheduleTone(ctx, 1567.98, 0.32, 0.22, 0.24, 'triangle');
      } else if (priority === 'alta') {
        scheduleTone(ctx, 1318.51, 0.0, 0.13, 0.19, 'sine');
        scheduleTone(ctx, 1318.51, 0.17, 0.18, 0.21, 'sine');
      } else {
        scheduleTone(ctx, 880.0, 0.0, 0.14, 0.15, 'sine');
        scheduleTone(ctx, 1108.73, 0.12, 0.2, 0.17, 'sine');
      }
    } catch {
      // ignore audio graph errors
    }
  };

  if (ctx.state === 'suspended') {
    void ctx.resume().then(trigger).catch(() => {});
  } else {
    trigger();
  }
}
