import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthResponse, CurrentUser, UserRole } from '../models/gymrpg.models';
import { OfflineWorkoutStore } from './offline-workout.store';
import { TimerService } from './timer.service';

const TOKEN_KEY = 'gymrpg_jwt_token';
const USER_KEY = 'gymrpg_current_user';
const EXPIRES_AT_KEY = 'gymrpg_jwt_expires_at';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly timer = inject(TimerService);
  private readonly offlineStore = inject(OfflineWorkoutStore);

  private readonly _token = signal<string | null>(this.loadValidToken());
  private readonly _user = signal<CurrentUser | null>(this._token() ? this.loadStoredUser() : null);

  readonly token = this._token.asReadonly();
  readonly currentUser = this._user.asReadonly();
  readonly isAuthenticated = computed(() => {
    const tok = this._token();
    const usr = this._user();
    if (!tok || !usr) return false;
    return !this.isTokenExpired(tok);
  });
  readonly userRole = computed<UserRole | null>(() => (this.isAuthenticated() ? this._user()?.role ?? null : null));

  constructor() {
    const usr = this._user();
    if (this.isAuthenticated() && usr) {
      this.offlineStore.setCurrentUser(usr.id);
    } else {
      this.clearStoredAuth();
      this.offlineStore.setCurrentUser(null);
    }
  }

  login(emailOrUsername: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/login', { emailOrUsername, password })
      .pipe(tap((res) => this.persistAuth(res)));
  }

  register(payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    role?: UserRole;
  }): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/register', payload)
      .pipe(tap((res) => this.persistAuth(res)));
  }

  refreshMe(): Observable<CurrentUser> {
    return this.http.get<CurrentUser>('/api/auth/me').pipe(
      tap((user) => {
        this._user.set(user);
        localStorage.setItem(USER_KEY, JSON.stringify(user));
      })
    );
  }

  updateLocalUser(user: CurrentUser): void {
    this._user.set(user);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  logout(): void {
    this.clearStoredAuth();
    this.timer.reset();
    this.offlineStore.setCurrentUser(null);
    this._token.set(null);
    this._user.set(null);
    this.router.navigate(['/login']);
  }

  getDefaultRouteForRole(role?: UserRole | null): string {
    switch (role ?? this.userRole()) {
      case 'Trainer':
        return '/trainer';
      case 'Admin':
        return '/admin';
      default:
        return '/dashboard';
    }
  }

  private persistAuth(res: AuthResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    if (res.expiresAtUtc) {
      localStorage.setItem(EXPIRES_AT_KEY, res.expiresAtUtc);
    }
    this._token.set(res.token);
    this._user.set(res.user);
    this.offlineStore.setCurrentUser(res.user.id);
  }

  private clearStoredAuth(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(EXPIRES_AT_KEY);
  }

  private loadValidToken(): string | null {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    if (this.isTokenExpired(token)) {
      this.clearStoredAuth();
      return null;
    }
    return token;
  }

  private isTokenExpired(token: string): boolean {
    const storedExp = localStorage.getItem(EXPIRES_AT_KEY);
    if (storedExp) {
      const expMs = Date.parse(storedExp);
      if (!Number.isNaN(expMs) && expMs <= Date.now()) {
        return true;
      }
    }

    try {
      const parts = token.split('.');
      if (parts.length !== 3) return true;
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64)) as { exp?: number };
      if (typeof payload.exp === 'number' && payload.exp * 1000 <= Date.now()) {
        return true;
      }
    } catch {
      return true;
    }

    return false;
  }

  private loadStoredUser(): CurrentUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as CurrentUser) : null;
    } catch {
      return null;
    }
  }
}
