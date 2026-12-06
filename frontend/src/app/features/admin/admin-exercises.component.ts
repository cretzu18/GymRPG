import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-admin-exercises',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
      <div class="text-2xl">⚙️</div>
      <h1 class="text-base font-bold text-white">Panou Administrator — Calibrare Biomecanică</h1>
      <p class="text-xs text-slate-400">Ecranul complet pentru Scenariul 4 va fi finalizat în Faza 4.</p>
    </div>
  `,
})
export class AdminExercisesComponent {}
