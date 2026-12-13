import { Injectable, computed, signal } from '@angular/core';
import { Subscription, interval } from 'rxjs';

export type TimerMode = 'idle' | 'execution' | 'rest';

export interface PersistedTimerState {
  mode: TimerMode;
  startedAtMs: number;
  targetRestSec: number;
  lastExecutionSec: number;
  lastRestTakenSec: number | null;
}

const TIMER_STORAGE_KEY = 'gymrpg_active_timer_v1';

/**
 * Cronometru Dual-Mode (Execuție Serie & Pauză Inversă 60-90s).
 * Folosește timestamp-uri reale (Date.now()) sincronizate cu RxJS interval,
 * astfel încât nu pierde timp dacă ecranul telefonului se blochează sau tab-ul intră în fundal.
 */
@Injectable({ providedIn: 'root' })
export class TimerService {
  private tickSub?: Subscription;

  readonly mode = signal<TimerMode>('idle');
  readonly startedAtMs = signal<number>(0);
  readonly targetRestSec = signal<number>(75);
  readonly elapsedSec = signal<number>(0);
  readonly lastExecutionSec = signal<number>(30);
  readonly lastRestTakenSec = signal<number | null>(null);

  readonly remainingRestSec = computed(() => {
    if (this.mode() !== 'rest') return this.targetRestSec();
    return Math.max(0, this.targetRestSec() - this.elapsedSec());
  });

  readonly restOvertimeSec = computed(() => {
    if (this.mode() !== 'rest') return 0;
    return Math.max(0, this.elapsedSec() - this.targetRestSec());
  });

  readonly restProgressPercent = computed(() => {
    const target = this.targetRestSec();
    if (target <= 0) return 0;
    if (this.mode() !== 'rest') return 0;
    return Math.min(100, (this.elapsedSec() / target) * 100);
  });

  /**
   * Indică dacă pauza actuală este în fereastra optimă [target - 15s, target + 15s] (+10% Bonus Cronometru).
   */
  readonly isInOptimalRestZone = computed(() => {
    if (this.mode() !== 'rest') return false;
    return Math.abs(this.elapsedSec() - this.targetRestSec()) <= 15;
  });

  constructor() {
    this.restoreFromStorage();
  }

  startExecution(defaultRestSec?: number): void {
    if (this.mode() === 'rest') {
      this.lastRestTakenSec.set(this.elapsedSec());
    }
    if (defaultRestSec && defaultRestSec > 0) {
      this.targetRestSec.set(defaultRestSec);
    }
    this.mode.set('execution');
    this.startedAtMs.set(Date.now());
    this.elapsedSec.set(0);
    this.persist();
    this.ensureTicking();
  }

  /**
   * Comută automat din execuția seriei în countdown de pauză (60-90s).
   * Returnează durata de execuție măsurată și durata pauzei anterioare pentru logarea seriei.
   */
  finishSetAndStartRest(targetRestSec: number): { executionSec: number; restTakenSec: number } {
    const measuredExec =
      this.mode() === 'execution'
        ? Math.max(1, this.elapsedSec())
        : 32;

    const recordedRest = this.lastRestTakenSec();
    const measuredRest =
      this.mode() === 'rest'
        ? this.elapsedSec()
        : recordedRest !== null
          ? recordedRest
          : targetRestSec;

    this.lastExecutionSec.set(measuredExec);
    this.lastRestTakenSec.set(null);
    this.targetRestSec.set(targetRestSec);
    this.mode.set('rest');
    this.startedAtMs.set(Date.now());
    this.elapsedSec.set(0);
    this.persist();
    this.ensureTicking();

    return { executionSec: measuredExec, restTakenSec: measuredRest };
  }

  skipRest(): void {
    if (this.mode() === 'rest') {
      this.lastRestTakenSec.set(this.elapsedSec());
    }
    this.mode.set('idle');
    this.elapsedSec.set(0);
    this.stopTicking();
    this.persist();
  }

  reset(): void {
    this.mode.set('idle');
    this.startedAtMs.set(0);
    this.elapsedSec.set(0);
    this.lastExecutionSec.set(30);
    this.lastRestTakenSec.set(null);
    this.stopTicking();
    localStorage.removeItem(TIMER_STORAGE_KEY);
  }

  formatClock(totalSeconds: number): string {
    const clamped = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  private ensureTicking(): void {
    if (this.tickSub) return;
    this.tickSub = interval(250).subscribe(() => {
      if (this.mode() === 'idle') {
        this.stopTicking();
        return;
      }
      const diffSec = Math.max(0, Math.floor((Date.now() - this.startedAtMs()) / 1000));
      this.elapsedSec.set(diffSec);
    });
  }

  private stopTicking(): void {
    this.tickSub?.unsubscribe();
    this.tickSub = undefined;
  }

  private persist(): void {
    const state: PersistedTimerState = {
      mode: this.mode(),
      startedAtMs: this.startedAtMs(),
      targetRestSec: this.targetRestSec(),
      lastExecutionSec: this.lastExecutionSec(),
      lastRestTakenSec: this.lastRestTakenSec(),
    };
    localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(state));
  }

  private restoreFromStorage(): void {
    try {
      const raw = localStorage.getItem(TIMER_STORAGE_KEY);
      if (!raw) return;
      const state = JSON.parse(raw) as PersistedTimerState;
      this.targetRestSec.set(state.targetRestSec || 75);
      this.lastExecutionSec.set(state.lastExecutionSec || 30);
      this.lastRestTakenSec.set(typeof state.lastRestTakenSec === 'number' ? state.lastRestTakenSec : null);
      if (state.mode !== 'idle' && state.startedAtMs > 0) {
        const diffSec = Math.max(0, Math.floor((Date.now() - state.startedAtMs) / 1000));
        if (diffSec < 3600) {
          this.mode.set(state.mode);
          this.startedAtMs.set(state.startedAtMs);
          this.elapsedSec.set(diffSec);
          this.ensureTicking();
        } else {
          localStorage.removeItem(TIMER_STORAGE_KEY);
        }
      }
    } catch {
      localStorage.removeItem(TIMER_STORAGE_KEY);
    }
  }
}
