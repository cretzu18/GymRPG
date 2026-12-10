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
    <div class="min-h-dvh flex items-center justify-center px-4 py-8 bg-[radial-gradient(ellipse_at_top,_rgba(34,211,238,0.12),_transparent_55%)]">
      <div class="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-2xl">
        <!-- Brand Header -->
        <div class="text-center mb-6">
          <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/20 to-emerald-500/20 border border-cyan-500/40 mb-3 shadow-[0_0_24px_rgba(34,211,238,0.2)]">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#22d3ee" stroke-width="2.2">
              <path d="M6.5 6.5h11M6.5 17.5h11M4 10v4M20 10v4M7 7v10M17 7v10" />
            </svg>
          </div>
          <h1 class="text-2xl font-bold tracking-tight text-white">GymRPG</h1>
          <p class="text-xs text-slate-400 mt-1">Monitorizare antrenamente & gamificare adaptivă</p>
        </div>

        <!-- Mode Toggle -->
        <div class="grid grid-cols-2 gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800 mb-5">
          <button
            type="button"
            (click)="isRegister.set(false); errorMsg.set('')"
            class="py-2 text-sm font-medium rounded-lg transition"
            [class]="!isRegister() ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'">
            Autentificare
          </button>
          <button
            type="button"
            (click)="isRegister.set(true); errorMsg.set('')"
            class="py-2 text-sm font-medium rounded-lg transition"
            [class]="isRegister() ? 'bg-cyan-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'">
            Cont nou
          </button>
        </div>

        @if (errorMsg()) {
          <div class="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-xs">
            {{ errorMsg() }}
          </div>
        }

        <form (ngSubmit)="submit()" class="space-y-3.5">
          @if (isRegister()) {
            <div>
              <label class="block text-xs text-slate-400 mb-1">Nume complet</label>
              <input
                [(ngModel)]="fullName"
                name="fullName"
                required
                placeholder="ex. Andrei Popescu"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-cyan-500 focus:outline-none" />
            </div>
            <div>
              <label class="block text-xs text-slate-400 mb-1">Username</label>
              <input
                [(ngModel)]="username"
                name="username"
                required
                placeholder="ex. andrei.fit"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-cyan-500 focus:outline-none" />
            </div>
            <div>
              <label class="block text-xs text-slate-400 mb-1">Email</label>
              <input
                [(ngModel)]="email"
                name="email"
                type="email"
                required
                placeholder="email@gymrpg.ro"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-cyan-500 focus:outline-none" />
            </div>
            <div>
              <label class="block text-xs text-slate-400 mb-1">Rol</label>
              <select
                [(ngModel)]="role"
                name="role"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-cyan-500 focus:outline-none">
                <option value="Athlete">Sportiv (profil Privat implicit)</option>
                <option value="Trainer">Antrenor Personal</option>
              </select>
            </div>
          } @else {
            <div>
              <label class="block text-xs text-slate-400 mb-1">Email sau Username</label>
              <input
                [(ngModel)]="emailOrUsername"
                name="emailOrUsername"
                required
                placeholder="sportiv.privat@gymrpg.ro"
                class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-cyan-500 focus:outline-none" />
            </div>
          }

          <div>
            <label class="block text-xs text-slate-400 mb-1">Parolă</label>
            <input
              [(ngModel)]="password"
              name="password"
              type="password"
              required
              placeholder="••••••••"
              class="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-cyan-500 focus:outline-none" />
          </div>

          <button
            type="submit"
            [disabled]="loading()"
            class="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-bold text-sm shadow-lg shadow-cyan-500/20 hover:brightness-110 active:scale-[0.99] transition disabled:opacity-50">
            {{ loading() ? 'Se procesează...' : isRegister() ? 'Creează cont RPG' : 'Intră în GymRPG' }}
          </button>
        </form>

        <!-- Conturi Demo Rapid (pentru Prezentarea Intermediară) -->
        @if (!isRegister()) {
          <div class="mt-6 pt-5 border-t border-slate-800">
            <p class="text-[11px] uppercase tracking-wider text-slate-400 mb-2.5 font-semibold">
              Acces rapid conturi demo (parolă: Demo123!)
            </p>
            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                (click)="quickLogin('sportiv.privat@gymrpg.ro')"
                class="text-left p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-cyan-500/50 transition">
                <div class="text-xs font-semibold text-cyan-300">S1/S2 Sportiv Privat</div>
                <div class="text-[10px] text-slate-400 truncate">andrei.privat</div>
              </button>
              <button
                type="button"
                (click)="quickLogin('antrenor@gymrpg.ro')"
                class="text-left p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 transition">
                <div class="text-xs font-semibold text-emerald-300">S2 Antrenor Mihai</div>
                <div class="text-[10px] text-slate-400 truncate">coach.mihai</div>
              </button>
              <button
                type="button"
                (click)="quickLogin('sportiv.public@gymrpg.ro')"
                class="text-left p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 transition">
                <div class="text-xs font-semibold text-amber-300">S3 Sportiv Public #4</div>
                <div class="text-[10px] text-slate-400 truncate">alex.arena</div>
              </button>
              <button
                type="button"
                (click)="quickLogin('admin@gymrpg.ro')"
                class="text-left p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-purple-500/50 transition">
                <div class="text-xs font-semibold text-purple-300">S4 Administrator</div>
                <div class="text-[10px] text-slate-400 truncate">admin.gymrpg</div>
              </button>
            </div>
            <button
              type="button"
              (click)="quickLogin('antrenor2@gymrpg.ro')"
              class="mt-2 w-full text-center py-1.5 px-3 rounded-xl bg-slate-950/70 border border-slate-800/80 hover:border-slate-700 text-[11px] text-slate-400 hover:text-slate-200 transition">
              S2 Test Confidențialitate: Antrenor neautorizat (coach.elena)
            </button>
          </div>
        }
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
