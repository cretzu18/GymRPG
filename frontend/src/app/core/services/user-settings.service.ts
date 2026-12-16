import { Injectable, effect, signal } from '@angular/core';

export type AppTheme = 'dark' | 'high-contrast' | 'light';
export type AppAccent = 'volt' | 'ice' | 'ember';
export type FontScale = 'normal' | 'large' | 'xlarge';
export type WeightStep = 1.25 | 2.5 | 5;
export type PageSizeOption = 4 | 6 | 10;

export interface UserSettingsState {
  theme: AppTheme;
  accent: AppAccent;
  fontScale: FontScale;
  reducedMotion: boolean;
  timerSoundEnabled: boolean;
  autoCheckOnExecEnd: boolean;
  weightStepKg: WeightStep;
  pageSize: PageSizeOption;
}

const STORAGE_KEY = 'gymrpg_user_settings_v1';

const DEFAULT_SETTINGS: UserSettingsState = {
  theme: 'dark',
  accent: 'volt',
  fontScale: 'normal',
  reducedMotion: false,
  timerSoundEnabled: true,
  autoCheckOnExecEnd: true,
  weightStepKg: 2.5,
  pageSize: 4,
};

@Injectable({ providedIn: 'root' })
export class UserSettingsService {
  private readonly initial = this.load();

  readonly theme = signal<AppTheme>(this.initial.theme);
  readonly accent = signal<AppAccent>(this.initial.accent);
  readonly fontScale = signal<FontScale>(this.initial.fontScale);
  readonly reducedMotion = signal<boolean>(this.initial.reducedMotion);
  readonly timerSoundEnabled = signal<boolean>(this.initial.timerSoundEnabled);
  readonly autoCheckOnExecEnd = signal<boolean>(this.initial.autoCheckOnExecEnd);
  readonly weightStepKg = signal<WeightStep>(this.initial.weightStepKg);
  readonly pageSize = signal<PageSizeOption>(this.initial.pageSize);

  constructor() {
    effect(() => {
      const state: UserSettingsState = {
        theme: this.theme(),
        accent: this.accent(),
        fontScale: this.fontScale(),
        reducedMotion: this.reducedMotion(),
        timerSoundEnabled: this.timerSoundEnabled(),
        autoCheckOnExecEnd: this.autoCheckOnExecEnd(),
        weightStepKg: this.weightStepKg(),
        pageSize: this.pageSize(),
      };
      this.applyToDom(state);
      this.persist(state);
    });
  }

  setTheme(theme: AppTheme): void {
    this.theme.set(theme);
  }

  setAccent(accent: AppAccent): void {
    this.accent.set(accent);
  }

  setFontScale(scale: FontScale): void {
    this.fontScale.set(scale);
  }

  setReducedMotion(enabled: boolean): void {
    this.reducedMotion.set(enabled);
  }

  setTimerSoundEnabled(enabled: boolean): void {
    this.timerSoundEnabled.set(enabled);
  }

  setAutoCheckOnExecEnd(enabled: boolean): void {
    this.autoCheckOnExecEnd.set(enabled);
  }

  setWeightStepKg(step: WeightStep): void {
    this.weightStepKg.set(step);
  }

  setPageSize(size: PageSizeOption): void {
    this.pageSize.set(size);
  }

  resetDefaults(): void {
    this.theme.set(DEFAULT_SETTINGS.theme);
    this.accent.set(DEFAULT_SETTINGS.accent);
    this.fontScale.set(DEFAULT_SETTINGS.fontScale);
    this.reducedMotion.set(DEFAULT_SETTINGS.reducedMotion);
    this.timerSoundEnabled.set(DEFAULT_SETTINGS.timerSoundEnabled);
    this.autoCheckOnExecEnd.set(DEFAULT_SETTINGS.autoCheckOnExecEnd);
    this.weightStepKg.set(DEFAULT_SETTINGS.weightStepKg);
    this.pageSize.set(DEFAULT_SETTINGS.pageSize);
  }

  private applyToDom(state: UserSettingsState): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.setAttribute('data-theme', state.theme);
    root.setAttribute('data-accent', state.accent);
    root.setAttribute('data-font-scale', state.fontScale);
    if (state.reducedMotion) {
      root.setAttribute('data-reduced-motion', 'true');
    } else {
      root.removeAttribute('data-reduced-motion');
    }
  }

  private persist(state: UserSettingsState): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }

  private load(): UserSettingsState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      const parsed = JSON.parse(raw) as Partial<UserSettingsState>;
      return {
        theme: parsed.theme === 'light' || parsed.theme === 'high-contrast' ? parsed.theme : 'dark',
        accent: parsed.accent === 'ice' || parsed.accent === 'ember' ? parsed.accent : 'volt',
        fontScale: parsed.fontScale === 'large' || parsed.fontScale === 'xlarge' ? parsed.fontScale : 'normal',
        reducedMotion: Boolean(parsed.reducedMotion),
        timerSoundEnabled: parsed.timerSoundEnabled !== false,
        autoCheckOnExecEnd: parsed.autoCheckOnExecEnd !== false,
        weightStepKg: parsed.weightStepKg === 1.25 || parsed.weightStepKg === 5 ? parsed.weightStepKg : 2.5,
        pageSize: parsed.pageSize === 6 || parsed.pageSize === 10 ? parsed.pageSize : 4,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }
}
