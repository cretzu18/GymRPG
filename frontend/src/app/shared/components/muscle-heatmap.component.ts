import { Component, Input, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ExerciseMuscleMappingDto } from '../../core/models/gymrpg.models';
import { I18nService } from '../../core/services/i18n.service';

@Component({
  selector: 'app-muscle-heatmap',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex flex-col items-center">
      <div class="flex items-center justify-center gap-3 px-2 py-1.5 rounded-2xl bg-iron-950/70 border border-iron-800/80 grid-texture">
        <!-- FAȚĂ (Anterior: Umeri, Piept, Brațe, Abdomen, Cvadriceps/Gambe) -->
        <div class="flex flex-col items-center">
          <svg [attr.width]="compact ? 82 : 114" [attr.height]="compact ? 142 : 196" viewBox="0 0 120 215" class="overflow-visible">
            <!-- Cap & Gât -->
            <ellipse cx="60" cy="19" rx="11.5" ry="13.5" fill="#1b1f24" stroke="#363c45" stroke-width="1.2" />
            <path d="M53 32 L67 32 L69 41 L51 41 Z" fill="#1b1f24" stroke="#262b32" stroke-width="1" />

            <!-- Umeri (Deltoizi anterior/lateral) -->
            <path d="M23 47 Q30 39 40 43 L38 59 Q26 60 22 54 Z" [attr.class]="zoneClass('shoulders')" />
            <path d="M97 47 Q90 39 80 43 L82 59 Q94 60 98 54 Z" [attr.class]="zoneClass('shoulders')" />

            <!-- Piept (Pectorali stânga/dreapta sculptați) -->
            <path d="M40 44 L59 46 L59 69 Q47 71 39 64 Z" [attr.class]="zoneClass('chest')" />
            <path d="M80 44 L61 46 L61 69 Q73 71 81 64 Z" [attr.class]="zoneClass('chest')" />

            <!-- Brațe (Biceps + Antebrațe) -->
            <path d="M22 58 L35 60 L32 93 L20 91 Z" [attr.class]="zoneClass('arms')" />
            <path d="M98 58 L85 60 L88 93 L100 91 Z" [attr.class]="zoneClass('arms')" />
            <path d="M20 94 L31 96 L27 126 L18 124 Z" [attr.class]="zoneClass('arms')" />
            <path d="M100 94 L89 96 L93 126 L102 124 Z" [attr.class]="zoneClass('arms')" />

            <!-- Abdomen (Six-pack) -->
            <rect x="44" y="72" width="14.5" height="11" rx="3" [attr.class]="zoneClass('abs')" />
            <rect x="61.5" y="72" width="14.5" height="11" rx="3" [attr.class]="zoneClass('abs')" />
            <rect x="45" y="85" width="13.5" height="11" rx="3" [attr.class]="zoneClass('abs')" />
            <rect x="61.5" y="85" width="13.5" height="11" rx="3" [attr.class]="zoneClass('abs')" />
            <rect x="46.5" y="98" width="12" height="12" rx="3" [attr.class]="zoneClass('abs')" />
            <rect x="61.5" y="98" width="12" height="12" rx="3" [attr.class]="zoneClass('abs')" />

            <!-- Picioare (Cvadriceps + Gambe) -->
            <path d="M40 114 L58 115 L56 160 L43 160 Z" [attr.class]="zoneClass('legs')" />
            <path d="M80 114 L62 115 L64 160 L77 160 Z" [attr.class]="zoneClass('legs')" />
            <path d="M43 165 L55 165 L53 202 L45 202 Z" [attr.class]="zoneClass('legs')" />
            <path d="M77 165 L65 165 L67 202 L75 202 Z" [attr.class]="zoneClass('legs')" />
          </svg>
          <span class="eyebrow text-[9px] mt-0.5">{{ i18n.t('svg.front') }}</span>
        </div>

        <!-- SPATE (Posterior: Umeri, Trapez/Dorsali, Triceps, Fesieri/Biceps femural) -->
        <div class="flex flex-col items-center">
          <svg [attr.width]="compact ? 82 : 114" [attr.height]="compact ? 142 : 196" viewBox="0 0 120 215" class="overflow-visible">
            <ellipse cx="60" cy="19" rx="11.5" ry="13.5" fill="#1b1f24" stroke="#363c45" stroke-width="1.2" />
            <path d="M53 32 L67 32 L69 41 L51 41 Z" fill="#1b1f24" stroke="#262b32" stroke-width="1" />

            <!-- Umeri posterior -->
            <path d="M23 47 Q30 39 40 43 L38 59 Q26 60 22 54 Z" [attr.class]="zoneClass('shoulders')" />
            <path d="M97 47 Q90 39 80 43 L82 59 Q94 60 98 54 Z" [attr.class]="zoneClass('shoulders')" />

            <!-- Spate (Trapez + Dorsali V-taper + Lombari) -->
            <path d="M46 38 L74 38 L83 56 L76 88 L61 98 L61 42 L59 42 L59 98 L44 88 L37 56 Z" [attr.class]="zoneClass('back')" />
            <path d="M46 92 L58 100 L58 110 L47 108 Z" [attr.class]="zoneClass('back')" />
            <path d="M74 92 L62 100 L62 110 L73 108 Z" [attr.class]="zoneClass('back')" />

            <!-- Brațe posterior (Triceps + Antebrațe) -->
            <path d="M22 58 L35 60 L32 93 L20 91 Z" [attr.class]="zoneClass('arms')" />
            <path d="M98 58 L85 60 L88 93 L100 91 Z" [attr.class]="zoneClass('arms')" />
            <path d="M20 94 L31 96 L27 126 L18 124 Z" [attr.class]="zoneClass('arms')" />
            <path d="M100 94 L89 96 L93 126 L102 124 Z" [attr.class]="zoneClass('arms')" />

            <!-- Picioare posterior (Fesieri + Hamstrings + Gambe) -->
            <path d="M41 112 L59 112 L58 130 Q48 133 41 126 Z" [attr.class]="zoneClass('legs')" />
            <path d="M79 112 L61 112 L62 130 Q72 133 79 126 Z" [attr.class]="zoneClass('legs')" />
            <path d="M42 133 L57 133 L55 162 L44 162 Z" [attr.class]="zoneClass('legs')" />
            <path d="M78 133 L63 133 L65 162 L76 162 Z" [attr.class]="zoneClass('legs')" />
            <path d="M43 166 L55 166 L53 202 L45 202 Z" [attr.class]="zoneClass('legs')" />
            <path d="M77 166 L65 166 L67 202 L75 202 Z" [attr.class]="zoneClass('legs')" />
          </svg>
          <span class="eyebrow text-[9px] mt-0.5">{{ i18n.t('svg.back') }}</span>
        </div>
      </div>

      @if (showLegend) {
        <div class="flex flex-wrap items-center justify-center gap-1.5 mt-2">
          @for (m of activePrimary(); track m.muscleGroupId) {
            <span class="chip chip-blood">
              <span class="w-1.5 h-1.5 rounded-full bg-blood shadow-[0_0_6px_#ff3b5c]"></span>
              {{ i18n.muscleName(m.name) }} 100%
            </span>
          }
          @for (m of activeSecondary(); track m.muscleGroupId) {
            <span class="chip chip-ember">
              <span class="w-1.5 h-1.5 rounded-full bg-ember shadow-[0_0_6px_#ff6b2c]"></span>
              {{ i18n.muscleName(m.name) }} 40%
            </span>
          }
        </div>
      }
    </div>
  `,
})
export class MuscleHeatmapComponent {
  readonly i18n = inject(I18nService);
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
