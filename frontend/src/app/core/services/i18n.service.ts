import { Injectable, signal } from '@angular/core';
import { AppLang, TRANSLATIONS } from '../i18n/translations';

const LANG_KEY = 'gymrpg_lang';

const MUSCLE_EN_MAP: Record<string, string> = {
  Piept: 'Chest',
  Spate: 'Back',
  Picioare: 'Legs',
  Umeri: 'Shoulders',
  'Brațe': 'Arms',
  Brate: 'Arms',
  Abdomen: 'Abs',
};

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly _lang = signal<AppLang>(this.loadInitialLang());
  readonly lang = this._lang.asReadonly();

  constructor() {
    this.syncHtmlLang(this._lang());
  }

  setLang(lang: AppLang): void {
    if (this._lang() === lang) return;
    this._lang.set(lang);
    localStorage.setItem(LANG_KEY, lang);
    this.syncHtmlLang(lang);
  }

  toggle(): void {
    this.setLang(this._lang() === 'ro' ? 'en' : 'ro');
  }

  t(key: string, params?: Record<string, string | number>): string {
    const dict = TRANSLATIONS[this._lang()];
    let text = dict[key] ?? TRANSLATIONS.ro[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }
    return text;
  }

  muscleName(name: string): string {
    if (this._lang() === 'ro') return name;
    return MUSCLE_EN_MAP[name] ?? name;
  }

  roleLabel(role: string | null | undefined): string {
    if (!role) return '';
    return this.t(`role.${role}`);
  }

  visibilityLabel(mode: string): string {
    return this.t(`vis.${mode}`);
  }

  accessSourceLabel(raw: string): string {
    if (raw.startsWith('Acces explicit')) return this.t('access.whitelist');
    return this.t('access.public');
  }

  avatarTierLabel(tier: string): string {
    switch (tier) {
      case 'GoldSpartanAura':
        return this.t('tier.GoldSpartanAura');
      case 'SilverAthlete':
        return this.t('tier.SilverAthlete');
      default:
        return this.t('tier.NoviceBorder');
    }
  }

  dateLocale(): string {
    return this._lang() === 'ro' ? 'ro' : 'en-US';
  }

  private loadInitialLang(): AppLang {
    try {
      const stored = localStorage.getItem(LANG_KEY);
      if (stored === 'en' || stored === 'ro') return stored;
    } catch {
      // ignore storage errors
    }
    return 'ro';
  }

  private syncHtmlLang(lang: AppLang): void {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }
}
