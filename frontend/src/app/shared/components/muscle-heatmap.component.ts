import { Component, Input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ExerciseMuscleMappingDto } from '../../core/models/gymrpg.models';

@Component({
  selector: 'app-muscle-heatmap',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex flex-col items-center">
      <div class="flex items-center justify-center gap-3">
        <!-- FAȚĂ (Piept, Umeri, Brațe, Abdomen, Picioare) -->
        <div class="flex flex-col items-center">
          <svg [attr.width]="compact ? 86 : 112" [attr.height]="compact ? 148 : 190" viewBox="0 0 120 210" class="overflow-visible">
            <!-- Cap & Gât -->
            <circle cx="60" cy="20" r="13" fill="#1e293b" stroke="#334155" stroke-width="1.2" />
            <rect x="54" y="33" width="12" height="9" rx="3" fill="#1e293b" />

            <!-- Umeri (Shoulders) -->
            <ellipse cx="30" cy="52" rx="11" ry="9" [attr.class]="zoneClass('shoulders')" />
            <ellipse cx="90" cy="52" rx="11" ry="9" [attr.class]="zoneClass('shoulders')" />

            <!-- Piept (Chest) -->
            <path d="M39 46 Q60 41 81 46 L79 69 Q60 74 41 69 Z" [attr.class]="zoneClass('chest')" />

            <!-- Brațe (Arms) -->
            <rect x="19" y="61" width="13" height="36" rx="6" [attr.class]="zoneClass('arms')" />
            <rect x="88" y="61" width="13" height="36" rx="6" [attr.class]="zoneClass('arms')" />
            <rect x="17" y="99" width="11" height="28" rx="5" [attr.class]="zoneClass('arms')" />
            <rect x="92" y="99" width="11" height="28" rx="5" [attr.class]="zoneClass('arms')" />

            <!-- Abdomen (Abs) -->
            <rect x="44" y="74" width="32" height="38" rx="7" [attr.class]="zoneClass('abs')" />
            <line x1="60" y1="76" x2="60" y2="110" stroke="#090d16" stroke-width="1.2" opacity="0.6" />
            <line x1="46" y1="87" x2="74" y2="87" stroke="#090d16" stroke-width="1.2" opacity="0.6" />
            <line x1="46" y1="98" x2="74" y2="98" stroke="#090d16" stroke-width="1.2" opacity="0.6" />

            <!-- Picioare (Legs - Cvadriceps & Gambe) -->
            <path d="M40 116 L58 116 L55 162 L41 162 Z" [attr.class]="zoneClass('legs')" />
            <path d="M62 116 L80 116 L79 162 L65 162 Z" [attr.class]="zoneClass('legs')" />
            <rect x="42" y="166" width="12" height="34" rx="5" [attr.class]="zoneClass('legs')" />
            <rect x="66" y="166" width="12" height="34" rx="5" [attr.class]="zoneClass('legs')" />
          </svg>
          <span class="text-[10px] uppercase tracking-wider text-slate-500 mt-0.5">Față</span>
        </div>

        <!-- SPATE (Umeri, Spate/Dorsali, Triceps, Fesieri/Biceps femural) -->
        <div class="flex flex-col items-center">
          <svg [attr.width]="compact ? 86 : 112" [attr.height]="compact ? 148 : 190" viewBox="0 0 120 210" class="overflow-visible">
            <circle cx="60" cy="20" r="13" fill="#1e293b" stroke="#334155" stroke-width="1.2" />
            <rect x="54" y="33" width="12" height="9" rx="3" fill="#1e293b" />

            <!-- Umeri posterior -->
            <ellipse cx="30" cy="52" rx="11" ry="9" [attr.class]="zoneClass('shoulders')" />
            <ellipse cx="90" cy="52" rx="11" ry="9" [attr.class]="zoneClass('shoulders')" />

            <!-- Spate (Back: Trapez, Dorsali, Lombari) -->
            <path d="M44 40 L76 40 L84 62 L75 102 L45 102 L36 62 Z" [attr.class]="zoneClass('back')" />
            <line x1="60" y1="44" x2="60" y2="100" stroke="#090d16" stroke-width="1.4" opacity="0.6" />

            <!-- Brațe posterior (Triceps) -->
            <rect x="19" y="61" width="13" height="36" rx="6" [attr.class]="zoneClass('arms')" />
            <rect x="88" y="61" width="13" height="36" rx="6" [attr.class]="zoneClass('arms')" />
            <rect x="17" y="99" width="11" height="28" rx="5" [attr.class]="zoneClass('arms')" />
            <rect x="92" y="99" width="11" height="28" rx="5" [attr.class]="zoneClass('arms')" />

            <!-- Picioare posterior (Fesieri, Hamstrings, Gambe) -->
            <ellipse cx="49" cy="116" rx="11" ry="10" [attr.class]="zoneClass('legs')" />
            <ellipse cx="71" cy="116" rx="11" ry="10" [attr.class]="zoneClass('legs')" />
            <rect x="41" y="128" width="14" height="35" rx="6" [attr.class]="zoneClass('legs')" />
            <rect x="65" y="128" width="14" height="35" rx="6" [attr.class]="zoneClass('legs')" />
            <rect x="42" y="166" width="12" height="34" rx="5" [attr.class]="zoneClass('legs')" />
            <rect x="66" y="166" width="12" height="34" rx="5" [attr.class]="zoneClass('legs')" />
          </svg>
          <span class="text-[10px] uppercase tracking-wider text-slate-500 mt-0.5">Spate</span>
        </div>
      </div>

      @if (showLegend) {
        <div class="flex flex-wrap items-center justify-center gap-2 mt-2 text-[11px]">
          @for (m of activePrimary(); track m.muscleGroupId) {
            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-500/15 text-red-300 border border-red-500/40 font-medium">
              <span class="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_6px_#ef4444]"></span>
              {{ m.name }} 100%
            </span>
          }
          @for (m of activeSecondary(); track m.muscleGroupId) {
            <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-200 border border-amber-400/40 font-medium">
              <span class="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_6px_#facc15]"></span>
              {{ m.name }} 40%
            </span>
          }
        </div>
      }
    </div>
  `,
})
export class MuscleHeatmapComponent {
  private readonly _groups = signal<ExerciseMuscleMappingDto[]>([]);

  @Input() set muscleGroups(value: ExerciseMuscleMappingDto[] | null | undefined) {
    this._groups.set(value ?? []);
  }

  @Input() compact = false;
  @Input() showLegend = true;

  readonly activePrimary = computed(() => this._groups().filter((g) => g.isPrimary));
  readonly activeSecondary = computed(() => this._groups().filter((g) => !g.isPrimary));

  zoneClass(zoneCode: string): string {
    const match = this._groups().find((g) => g.svgZoneCode === zoneCode);
    if (!match) return 'muscle-inactive';
    return match.isPrimary ? 'muscle-primary-glow' : 'muscle-secondary-glow';
  }
}
