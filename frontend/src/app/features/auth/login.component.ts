import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { UserRole } from '../../core/models/gymrpg.models';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="min-h-dvh flex items-center justify-center px-4 py-8 grid-texture relative overflow-hidden">
      <!-- Ambient Volt & Ember spotlights -->
      <div class="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[28rem] h-[28rem] rounded-full bg-volt/10 blur-[110px]"></div>
      <div class="pointer-events-none absolute -bottom-24 right-0 w-[20rem] h-[20rem] rounded-full bg-ember/10 blur-[90px]"></div>

      <div class="w-full max-w-md card overflow-hidden shadow-2xl animate-[rise_0.45s_ease_both]">
        <!-- Top Hazard Bar -->
        <div class="h-1.5 w-full hazard"></div>

        <div class="p-6">
          <!-- Brand Header -->
          <div class="text-center mb-6">
            <div class="inline-flex items-center justify-center w-16 h-16 hex bg-volt mb-3 shadow-[0_0_28px_rgba(200,255,61,0.4)]">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#08090b" stroke-width="2.5" stroke-linecap="round">
                <path d="M6.5 6.5h11M6.5 17.5h11M3.5 9.5v5M20.5 9.5v5M7 7v10M17 7v10" />
              </svg>
            </div>
            <h1 class="display text-4xl text-white">GYM<span class="text-volt">RPG</span></h1>
            <p class="eyebrow mt-1.5">Progressive Overload · Live Heatmap · RPG Radar</p>
          </div>

          <!-- Mode Toggle -->
          <div class="segment grid-cols-2 mb-5">
            <button
              type="button"
              (click)="isRegister.set(false); errorMsg.set('')"
              [class.on]="!isRegister()">
              Autentificare
            </button>
            <button
              type="button"
              (click)="isRegister.set(true); errorMsg.set('')"
              [class.on]="isRegister()">
              Cont Nou
            </button>
          </div>

          @if (errorMsg()) {
            <div class="mb-4 p-3 rounded-xl bg-blood/15 border border-blood/40 text-xs text-rose-200 font-medium">
              {{ errorMsg() }}
            </div>
          }

          <form (ngSubmit)="submit()" class="space-y-3.5">
            @if (isRegister()) {
              <div>
                <label class="field-label">Nume complet</label>
                <input [(ngModel)]="fullName" name="fullName" required placeholder="ex. Andrei Popescu" class="field" />
              </div>
              <div>
                <label class="field-label">Username</label>
                <input [(ngModel)]="username" name="username" required placeholder="ex. andrei.fit" class="field" />
              </div>
              <div>
                <label class="field-label">Email</label>
                <input [(ngModel)]="email" name="email" type="email" required placeholder="email@gymrpg.ro" class="field" />
              </div>
              <div>
                <label class="field-label">Rol</label>
                <select [(ngModel)]="role" name="role" class="field">
                  <option value="Athlete">Sportiv (profil Privat implicit)</option>
                  <option value="Trainer">Antrenor Personal</option>
                </select>
              </div>
            } @else {
              <div>
                <label class="field-label">Email sau Username</label>
                <input [(ngModel)]="emailOrUsername" name="emailOrUsername" required placeholder="sportiv.privat@gymrpg.ro" class="field" />
              </div>
            }

            <div>
              <label class="field-label">Parolă</label>
              <input [(ngModel)]="password" name="password" type="password" required placeholder="••••••••" class="field" />
            </div>

            <button
              type="submit"
              [disabled]="loading()"
              class="btn btn-volt btn-shine w-full py-3.5 text-base tracking-wider mt-1">
              {{ loading() ? 'SE CONECTEAZĂ...' : isRegister() ? 'CREEAZĂ CONT RPG' : 'INTRĂ ÎN SALĂ →' }}
            </button>
          </form>

          <!-- Conturi Demo Rapid -->
          @if (!isRegister()) {
            <div class="mt-6 pt-5 border-t border-iron-800">
              <div class="flex items-center justify-between mb-2.5">
                <span class="eyebrow">Acces Rapid Demo</span>
                <span class="chip chip-iron">Parolă: Demo123!</span>
              </div>

              <div class="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  (click)="quickLogin('sportiv.privat@gymrpg.ro')"
                  class="card-inset p-2.5 text-left hover:border-volt/60 transition group">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold uppercase text-xs text-volt">S1/S2 Privat</span>
                    <span class="text-iron-500 group-hover:text-volt text-xs">→</span>
                  </div>
                  <div class="text-[11px] text-iron-400 truncate mt-0.5">andrei.privat</div>
                </button>

                <button
                  type="button"
                  (click)="quickLogin('antrenor@gymrpg.ro')"
                  class="card-inset p-2.5 text-left hover:border-ice/60 transition group">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold uppercase text-xs text-ice">S2 Antrenor</span>
                    <span class="text-iron-500 group-hover:text-ice text-xs">→</span>
                  </div>
                  <div class="text-[11px] text-iron-400 truncate mt-0.5">coach.mihai</div>
                </button>

                <button
                  type="button"
                  (click)="quickLogin('sportiv.public@gymrpg.ro')"
                  class="card-inset p-2.5 text-left hover:border-gold/60 transition group">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold uppercase text-xs text-gold">S3 Arena #4</span>
                    <span class="text-iron-500 group-hover:text-gold text-xs">→</span>
                  </div>
                  <div class="text-[11px] text-iron-400 truncate mt-0.5">alex.arena</div>
                </button>

                <button
                  type="button"
                  (click)="quickLogin('admin@gymrpg.ro')"
                  class="card-inset p-2.5 text-left hover:border-ember/60 transition group">
                  <div class="flex items-center justify-between">
                    <span class="font-display font-bold uppercase text-xs text-ember">S4 Admin</span>
                    <span class="text-iron-500 group-hover:text-ember text-xs">→</span>
                  </div>
                  <div class="text-[11px] text-iron-400 truncate mt-0.5">admin.gymrpg</div>
                </button>
              </div>

              <button
                type="button"
                (click)="quickLogin('antrenor2@gymrpg.ro')"
                class="mt-2 w-full py-2 px-3 rounded-xl bg-iron-950 border border-iron-800 hover:border-blood/50 text-[11px] text-iron-400 hover:text-iron-200 transition">
                S2 Test Confidențialitate (HTTP 403): Antrenor neautorizat · coach.elena
              </button>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly isRegister = signal(false);
  readonly loading = signal(false);
  readonly errorMsg = signal('');

  emailOrUsername = 'sportiv.privat@gymrpg.ro';
  password = 'Demo123!';
  fullName = '';
  username = '';
  email = '';
  role: UserRole = 'Athlete';

  quickLogin(accountEmail: string): void {
    this.emailOrUsername = accountEmail;
    this.password = 'Demo123!';
    this.submit();
  }

  submit(): void {
    this.errorMsg.set('');
    this.loading.set(true);

    const obs = this.isRegister()
      ? this.auth.register({
          username: this.username,
          email: this.email,
          fullName: this.fullName,
          password: this.password,
          role: this.role,
        })
      : this.auth.login(this.emailOrUsername, this.password);

    obs.subscribe({
      next: (res) => {
        this.loading.set(false);
        this.router.navigate([this.auth.getDefaultRouteForRole(res.user.role)]);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.detail ?? 'Autentificare eșuată. Verifică datele introduse.');
      },
    });
  }
}
