import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { App } from './app';
import { I18nService } from './core/services/i18n.service';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('should create the GymRPG shell component', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should switch language between RO and EN and persist choice', () => {
    const i18n = TestBed.inject(I18nService);
    expect(i18n.lang()).toBe('ro');
    expect(i18n.muscleName('Piept')).toBe('Piept');

    i18n.setLang('en');
    expect(i18n.lang()).toBe('en');
    expect(localStorage.getItem('gymrpg_lang')).toBe('en');
    expect(i18n.t('nav.logout')).toBe('Sign Out');
    expect(i18n.muscleName('Piept')).toBe('Chest');
  });
});
