import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UnlockedBadgeDto } from '../../core/models/gymrpg.models';

@Component({
  selector: 'app-badge-icon',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="relative inline-flex items-center justify-center rounded-xl transition-transform"
      [class.w-12]="size === 'md'"
      [class.h-12]="size === 'md'"
      [class.w-8]="size === 'sm'"
      [class.h-8]="size === 'sm'"
      [class.opacity-40]="locked"
      [class.grayscale]="locked"
      [style.border]="'1.5px solid ' + (locked ? '#334155' : badge.auraColorHex)"
      [style.boxShadow]="locked ? 'none' : '0 0 12px ' + badge.auraColorHex + '55'"
      [style.background]="'radial-gradient(circle, ' + (locked ? '#1e293b' : badge.auraColorHex + '28') + ' 0%, #0f172a 100%)'">
      @switch (badge.category) {
        @case ('Timer') {
          <svg [attr.width]="size === 'sm' ? 16 : 24" [attr.height]="size === 'sm' ? 16 : 24" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#64748b' : badge.auraColorHex" stroke-width="2">
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 2.5" />
            <path d="M9 2h6" />
          </svg>
        }
        @case ('Symmetry') {
          <svg [attr.width]="size === 'sm' ? 16 : 24" [attr.height]="size === 'sm' ? 16 : 24" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#64748b' : badge.auraColorHex" stroke-width="2">
            <polygon points="12 2 20.5 7 20.5 17 12 22 3.5 17 3.5 7" />
            <polygon points="12 6.5 16.8 9.2 16.8 14.8 12 17.5 7.2 14.8 7.2 9.2" opacity="0.65" />
          </svg>
        }
        @case ('Streak') {
          <svg [attr.width]="size === 'sm' ? 16 : 24" [attr.height]="size === 'sm' ? 16 : 24" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#64748b' : badge.auraColorHex" stroke-width="2">
            <path d="M12 2c1 4-2 6-2 10a4 4 0 0 0 8 0c0-3-2-5-2-7 3 2 5 5 5 9a9 9 0 1 1-18 0c0-4 3-8 9-12Z" />
          </svg>
        }
        @default {
          <svg [attr.width]="size === 'sm' ? 16 : 24" [attr.height]="size === 'sm' ? 16 : 24" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#64748b' : badge.auraColorHex" stroke-width="2">
            <path d="M12 2 4 5v6c0 5.5 3.4 9.7 8 11 4.6-1.3 8-5.5 8-11V5l-8-3Z" />
            <path d="M9 12l2 2 4-4" />
          </svg>
        }
      }
    </div>
  `,
})
export class BadgeIconComponent {
  @Input({ required: true }) badge!: UnlockedBadgeDto;
  @Input() locked = false;
  @Input() size: 'sm' | 'md' = 'md';
}
