import { Injectable, computed, inject, signal } from '@angular/core';
import { Subject, Subscription, interval } from 'rxjs';
import { UserSettingsService } from './user-settings.service';

export type TimerMode = 'idle' | 'execution' | 'rest';

export interface PersistedTimerState {
  mode: TimerMode;
  isPaused: boolean;
  startedAtMs: number;
  pausedElapsedSec: number;
  targetExecutionSec: number;
  targetRestSec: number;
  lastExecutionSec: number;
  lastRestTakenSec: number | null;
}

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener?(type: string, listener: () => void): void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
}

const TIMER_STORAGE_KEY = 'gymrpg_active_timer_v2';
const LEGACY_TIMER_STORAGE_KEY = 'gymrpg_active_timer_v1';

/**
 * Cronometru Dual-Mode (Execuție Serie calculată din exercițiu + repetări & Pauză 90s).
 * Comută automat între execuție și pauză la expirarea timpului, suportă Pauză/Continuare,
 * Skip, ajustări rapide de pauză (-15s/+15s/+30s), oprire automată la finalul exercițiului
 * și Screen Wake Lock (navigator.wakeLock) cât timp rulează.
 */
@Injectable({ providedIn: 'root' })
export class TimerService {
  static readonly DEFAULT_REST_SEC = 90;
  static readonly DEFAULT_EXECUTION_SEC = 30;

  private readonly settings = inject(UserSettingsService);
  private tickSub?: Subscription;
  private wakeLockSentinel: WakeLockSentinelLike | null = null;
  private autoCycleEnabled = true;
  private restEnteredFromAutoExec = false;
  private lastCountdownCueSec: number | null = null;
  private readonly _phaseCompleted$ = new Subject<'execution' | 'rest'>();

  readonly phaseCompleted$ = this._phaseCompleted$.asObservable();

  readonly mode = signal<TimerMode>('idle');
  readonly isPaused = signal<boolean>(false);
  readonly wakeLockActive = signal<boolean>(false);
  readonly startedAtMs = signal<number>(0);
  readonly targetExecutionSec = signal<number>(TimerService.DEFAULT_EXECUTION_SEC);
  readonly targetRestSec = signal<number>(TimerService.DEFAULT_REST_SEC);
  readonly elapsedSec = signal<number>(0);
  readonly lastExecutionSec = signal<number>(TimerService.DEFAULT_EXECUTION_SEC);
  readonly lastRestTakenSec = signal<number | null>(null);

  readonly remainingExecutionSec = computed(() => {
    if (this.mode() !== 'execution') return this.targetExecutionSec();
    return Math.max(0, this.targetExecutionSec() - this.elapsedSec());
  });

  readonly remainingRestSec = computed(() => {
    if (this.mode() !== 'rest') return this.targetRestSec();
    return Math.max(0, this.targetRestSec() - this.elapsedSec());
  });

  readonly restOvertimeSec = computed(() => {
    if (this.mode() !== 'rest') return 0;
    return Math.max(0, this.elapsedSec() - this.targetRestSec());
  });

  readonly executionProgressPercent = computed(() => {
    const target = this.targetExecutionSec();
    if (target <= 0 || this.mode() !== 'execution') return 0;
    return Math.min(100, (this.elapsedSec() / target) * 100);
  });

  readonly restProgressPercent = computed(() => {
    const target = this.targetRestSec();
    if (target <= 0 || this.mode() !== 'rest') return 0;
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
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(LEGACY_TIMER_STORAGE_KEY);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.mode() !== 'idle' && !this.isPaused()) {
          void this.acquireWakeLock();
        }
      });
    }
    this.restoreFromStorage();
  }

  /**
   * Tempo realist (secunde per repetare) în funcție de complexitatea biomecanică (Ci).
   */
  static getSecPerRep(effortCoeff: number): number {
    const coeff = Number(effortCoeff) || 1.0;
    return coeff >= 1.3 ? 4.0 : coeff >= 1.1 ? 3.5 : coeff >= 0.95 ? 3.0 : 2.5;
  }

  /**
   * Calculează durata estimată de execuție (secunde) pe baza biomecanicii exercițiului (Ci / izometric)
   * și a numărului de repetări (sau a duratei țintă pentru exercițiile cronometrate).
   */
  static calculateExecutionSec(params: {
    isTimed: boolean;
    effortCoeff: number;
    reps: number;
    executionSec?: number;
  }): number {
    if (params.isTimed) {
      return Math.max(5, Math.round(Number(params.executionSec) || 60));
    }

    const safeReps = Math.max(1, Math.round(Number(params.reps) || 1));
    const secPerRep = TimerService.getSecPerRep(params.effortCoeff);

    return Math.max(10, Math.round(safeReps * secPerRep));
  }

  /**
   * Controlează dacă cronometrul trebuie să continue ciclul automat (false când toate seriile exercițiului sunt bifate).
   */
  setAutoCycleEnabled(enabled: boolean): void {
    this.autoCycleEnabled = enabled;
  }

  /**
   * Sincronizează durata următoarei faze de execuție atunci când utilizatorul schimbă exercițiul sau repetările.
   */
  setNextExecutionSec(executionSec: number): void {
    const clamped = Math.max(5, Math.round(executionSec));
    if (this.mode() !== 'execution' && this.targetExecutionSec() !== clamped) {
      this.targetExecutionSec.set(clamped);
      if (this.mode() === 'rest') {
        this.persist();
      }
    }
  }

  startExecution(executionSec: number, restSec: number = TimerService.DEFAULT_REST_SEC): void {
    if (this.mode() === 'rest') {
      this.lastRestTakenSec.set(this.elapsedSec());
    }
    this.targetExecutionSec.set(Math.max(5, Math.round(executionSec)));
    this.targetRestSec.set(Math.max(15, Math.round(restSec)));
    this.mode.set('execution');
    this.isPaused.set(false);
    this.restEnteredFromAutoExec = false;
    this.lastCountdownCueSec = null;
    this.startedAtMs.set(Date.now());
    this.elapsedSec.set(0);
    this.persist();
    this.ensureTicking();
    void this.acquireWakeLock();
  }

  startRest(restSec: number = TimerService.DEFAULT_REST_SEC, nextExecutionSec?: number): void {
    if (this.mode() === 'execution') {
      this.lastExecutionSec.set(Math.max(1, this.elapsedSec()));
    }
    if (typeof nextExecutionSec === 'number' && nextExecutionSec > 0) {
      this.targetExecutionSec.set(Math.max(5, Math.round(nextExecutionSec)));
    }
    this.targetRestSec.set(Math.max(15, Math.round(restSec)));
    this.mode.set('rest');
    this.isPaused.set(false);
    this.restEnteredFromAutoExec = false;
    this.lastCountdownCueSec = null;
    this.startedAtMs.set(Date.now());
    this.elapsedSec.set(0);
    this.persist();
    this.ensureTicking();
    void this.acquireWakeLock();
  }

  /**
   * Ajustează rapid durata execuției active (ex. +10s pentru un tempo mai lent sau repetări suplimentare).
   */
  adjustExecutionTime(deltaSec: number): void {
    if (this.mode() !== 'execution') return;

    const currentElapsed = this.isPaused()
      ? this.elapsedSec()
      : Math.max(0, Math.floor((Date.now() - this.startedAtMs()) / 1000));

    const nextTarget = Math.min(600, Math.max(5, this.targetExecutionSec() + deltaSec));
    this.targetExecutionSec.set(nextTarget);
    this.lastCountdownCueSec = null;

    if (currentElapsed >= nextTarget) {
      this.lastExecutionSec.set(Math.max(1, currentElapsed));
      this.mode.set('rest');
      this.isPaused.set(false);
      this.restEnteredFromAutoExec = true;
      this.startedAtMs.set(Date.now());
      this.elapsedSec.set(0);
      this.persist();
      this.ensureTicking();
      void this.acquireWakeLock();
      this.playCue('execution');
      this._phaseCompleted$.next('execution');
      return;
    }

    this.elapsedSec.set(currentElapsed);
    this.persist();
  }

  /**
   * Ajustează rapid durata pauzei active (ex. -15s, +15s, +30s) fără a întrerupe cronometrul.
   */
  adjustRestTime(deltaSec: number): void {
    if (this.mode() !== 'rest') return;

    const currentElapsed = this.isPaused()
      ? this.elapsedSec()
      : Math.max(0, Math.floor((Date.now() - this.startedAtMs()) / 1000));

    const nextTarget = Math.min(600, Math.max(15, this.targetRestSec() + deltaSec));
    this.targetRestSec.set(nextTarget);
    this.lastCountdownCueSec = null;

    if (currentElapsed >= nextTarget) {
      this.lastRestTakenSec.set(currentElapsed);
      if (this.autoCycleEnabled) {
        this.mode.set('execution');
        this.isPaused.set(false);
        this.startedAtMs.set(Date.now());
        this.elapsedSec.set(0);
        this.persist();
        this.ensureTicking();
        void this.acquireWakeLock();
      } else {
        this.stop();
      }
      this._phaseCompleted$.next('rest');
      return;
    }

    this.elapsedSec.set(currentElapsed);
    this.persist();
  }

  /**
   * Pune pe pauză sau reia faza activă (execuție sau pauză) din secunda exactă.
   */
  togglePause(): void {
    if (this.mode() === 'idle') return;

    if (!this.isPaused()) {
      const currentElapsed = Math.max(0, Math.floor((Date.now() - this.startedAtMs()) / 1000));
      this.elapsedSec.set(currentElapsed);
      this.isPaused.set(true);
      this.stopTicking();
      this.persist();
      void this.releaseWakeLock();
    } else {
      this.startedAtMs.set(Date.now() - this.elapsedSec() * 1000);
      this.isPaused.set(false);
      this.persist();
      this.ensureTicking();
      void this.acquireWakeLock();
    }
  }

  /**
   * Sare imediat la faza următoare: Execuție -> Pauză (90s) sau Pauză -> Execuție.
   */
  skipPhase(nextExecutionSec?: number, restSec: number = TimerService.DEFAULT_REST_SEC): void {
    const execSec = Math.max(5, Math.round(nextExecutionSec ?? this.targetExecutionSec()));
    const safeRestSec = Math.max(15, Math.round(restSec));

    if (this.mode() === 'execution') {
      this.startRest(safeRestSec, execSec);
    } else if (this.mode() === 'rest') {
      this.startExecution(execSec, safeRestSec);
    } else {
      this.startExecution(execSec, safeRestSec);
    }
  }

  /**
   * Comută din execuția seriei în countdown de pauză (90s) la bifarea unei serii,
   * sau oprește cronometrul dacă aceasta a fost ultima serie a exercițiului.
   */
  finishSetAndStartRest(
    targetRestSec: number = TimerService.DEFAULT_REST_SEC,
    nextExecutionSec?: number,
    hasMoreSets = true
  ): { executionSec: number; restTakenSec: number } {
    const measuredExec =
      this.mode() === 'execution' && this.elapsedSec() > 0
        ? this.elapsedSec()
        : this.lastExecutionSec() || Math.max(5, Math.round(nextExecutionSec ?? this.targetExecutionSec()));

    const recordedRest = this.lastRestTakenSec();
    const measuredRest =
      this.mode() === 'rest' && !this.restEnteredFromAutoExec
        ? this.elapsedSec()
        : recordedRest !== null
          ? recordedRest
          : targetRestSec;

    this.restEnteredFromAutoExec = false;
    this.lastCountdownCueSec = null;
    this.lastExecutionSec.set(measuredExec);
    this.lastRestTakenSec.set(null);

    if (!hasMoreSets) {
      this.stop();
      return { executionSec: measuredExec, restTakenSec: measuredRest };
    }

    if (typeof nextExecutionSec === 'number' && nextExecutionSec > 0) {
      this.targetExecutionSec.set(Math.max(5, Math.round(nextExecutionSec)));
    }
    this.targetRestSec.set(Math.max(15, Math.round(targetRestSec)));
    this.mode.set('rest');
    this.isPaused.set(false);
    this.startedAtMs.set(Date.now());
    this.elapsedSec.set(0);
    this.persist();
    this.ensureTicking();
    void this.acquireWakeLock();

    return { executionSec: measuredExec, restTakenSec: measuredRest };
  }

  /**
   * Oprește cronometrul (ex. la finalizarea ultimei serii a unui exercițiu), păstrând valorile măsurate.
   */
  stop(): void {
    this.mode.set('idle');
    this.isPaused.set(false);
    this.lastCountdownCueSec = null;
    this.startedAtMs.set(0);
    this.elapsedSec.set(0);
    this.targetRestSec.set(TimerService.DEFAULT_REST_SEC);
    this.stopTicking();
    void this.releaseWakeLock();
    localStorage.removeItem(TIMER_STORAGE_KEY);
  }

  reset(): void {
    this.mode.set('idle');
    this.isPaused.set(false);
    this.lastCountdownCueSec = null;
    this.startedAtMs.set(0);
    this.elapsedSec.set(0);
    this.targetExecutionSec.set(TimerService.DEFAULT_EXECUTION_SEC);
    this.targetRestSec.set(TimerService.DEFAULT_REST_SEC);
    this.lastExecutionSec.set(TimerService.DEFAULT_EXECUTION_SEC);
    this.lastRestTakenSec.set(null);
    this.stopTicking();
    void this.releaseWakeLock();
    localStorage.removeItem(TIMER_STORAGE_KEY);
  }

  formatClock(totalSeconds: number): string {
    const clamped = Math.max(0, Math.floor(totalSeconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  playCue(kind: 'execution' | 'rest' | 'test' = 'rest', force = false): void {
    if (!force && !this.settings.timerSoundEnabled()) return;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(kind === 'rest' ? [120, 60, 120] : [80]);
      }
    } catch {
      // ignore vibration errors
    }

    try {
      if (typeof window === 'undefined') return;
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = kind === 'execution' ? 660 : 880;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
      osc.onended = () => {
        void ctx.close();
      };
    } catch {
      // ignore audio autoplay restrictions
    }
  }

  /**
   * Semnal audio + vibrație subtilă pentru ultimele 3 secunde (3-2-1), util când telefonul nu e în mână.
   */
  private playCountdownTick(): void {
    if (!this.settings.timerSoundEnabled()) return;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(30);
      }
    } catch {
      // ignore vibration errors
    }

    try {
      if (typeof window === 'undefined') return;
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 520;
      gain.gain.setValueAtTime(0.045, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
      osc.onended = () => {
        void ctx.close();
      };
    } catch {
      // ignore audio autoplay restrictions
    }
  }

  private ensureTicking(): void {
    if (this.tickSub) return;
    this.tickSub = interval(250).subscribe(() => {
      const currentMode = this.mode();
      if (currentMode === 'idle' || this.isPaused()) {
        this.stopTicking();
        return;
      }

      const diffSec = Math.max(0, Math.floor((Date.now() - this.startedAtMs()) / 1000));

      if (currentMode === 'execution' && diffSec >= this.targetExecutionSec()) {
        this.lastExecutionSec.set(this.targetExecutionSec());
        this.mode.set('rest');
        this.restEnteredFromAutoExec = true;
        this.lastCountdownCueSec = null;
        this.startedAtMs.set(Date.now());
        this.elapsedSec.set(0);
        this.persist();
        this.playCue('execution');
        this._phaseCompleted$.next('execution');
        return;
      }

      if (currentMode === 'rest' && diffSec >= this.targetRestSec()) {
        this.lastRestTakenSec.set(this.targetRestSec());
        this.lastCountdownCueSec = null;
        if (this.autoCycleEnabled) {
          this.mode.set('execution');
          this.startedAtMs.set(Date.now());
          this.elapsedSec.set(0);
          this.persist();
        } else {
          this.stop();
        }
        this.playCue('rest');
        this._phaseCompleted$.next('rest');
        return;
      }

      const targetSec = currentMode === 'execution' ? this.targetExecutionSec() : this.targetRestSec();
      const remaining = targetSec - diffSec;
      if (remaining >= 1 && remaining <= 3 && this.lastCountdownCueSec !== remaining) {
        this.lastCountdownCueSec = remaining;
        this.playCountdownTick();
      }

      this.elapsedSec.set(diffSec);
    });
  }

  private stopTicking(): void {
    this.tickSub?.unsubscribe();
    this.tickSub = undefined;
  }

  private async acquireWakeLock(): Promise<void> {
    if (typeof navigator === 'undefined') return;
    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock) return;
    if (this.wakeLockSentinel && !this.wakeLockSentinel.released) return;

    try {
      const sentinel = await nav.wakeLock.request('screen');
      this.wakeLockSentinel = sentinel;
      this.wakeLockActive.set(true);
      sentinel.addEventListener?.('release', () => {
        if (this.wakeLockSentinel === sentinel) {
          this.wakeLockSentinel = null;
          this.wakeLockActive.set(false);
        }
      });
    } catch {
      this.wakeLockActive.set(false);
    }
  }

  private async releaseWakeLock(): Promise<void> {
    const sentinel = this.wakeLockSentinel;
    this.wakeLockSentinel = null;
    this.wakeLockActive.set(false);
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {
        // ignore release errors
      }
    }
  }

  private persist(): void {
    const state: PersistedTimerState = {
      mode: this.mode(),
      isPaused: this.isPaused(),
      startedAtMs: this.startedAtMs(),
      pausedElapsedSec: this.elapsedSec(),
      targetExecutionSec: this.targetExecutionSec(),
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
      const execTarget = Math.max(5, Math.round(state.targetExecutionSec || TimerService.DEFAULT_EXECUTION_SEC));
      const restTarget = Math.max(15, Math.round(state.targetRestSec || TimerService.DEFAULT_REST_SEC));

      this.targetExecutionSec.set(execTarget);
      this.targetRestSec.set(restTarget);
      this.lastExecutionSec.set(state.lastExecutionSec || TimerService.DEFAULT_EXECUTION_SEC);
      this.lastRestTakenSec.set(typeof state.lastRestTakenSec === 'number' ? state.lastRestTakenSec : null);

      if (state.mode === 'idle') return;

      if (state.isPaused) {
        this.mode.set(state.mode);
        this.isPaused.set(true);
        this.elapsedSec.set(Math.max(0, Math.floor(state.pausedElapsedSec || 0)));
        this.startedAtMs.set(Date.now() - this.elapsedSec() * 1000);
        return;
      }

      if (state.startedAtMs > 0) {
        const diffSec = Math.max(0, Math.floor((Date.now() - state.startedAtMs) / 1000));
        if (diffSec >= 3600) {
          localStorage.removeItem(TIMER_STORAGE_KEY);
          return;
        }

        // Simulează comutările automate petrecute cât timp tab-ul a fost închis
        let mode: TimerMode = state.mode;
        let remainingElapsed = diffSec;
        while (true) {
          const phaseDuration = mode === 'execution' ? execTarget : restTarget;
          if (remainingElapsed < phaseDuration) break;
          remainingElapsed -= phaseDuration;
          if (mode === 'execution') {
            this.lastExecutionSec.set(execTarget);
            mode = 'rest';
          } else {
            this.lastRestTakenSec.set(restTarget);
            mode = 'execution';
          }
        }

        this.mode.set(mode);
        this.isPaused.set(false);
        this.elapsedSec.set(remainingElapsed);
        this.startedAtMs.set(Date.now() - remainingElapsed * 1000);
        this.persist();
        this.ensureTicking();
        void this.acquireWakeLock();
      }
    } catch {
      localStorage.removeItem(TIMER_STORAGE_KEY);
    }
  }
}
