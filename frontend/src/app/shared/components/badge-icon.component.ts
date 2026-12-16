import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UnlockedBadgeDto } from '../../core/models/gymrpg.models';

@Component({
  selector: 'app-badge-icon',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="relative inline-flex items-center justify-center shrink-0 transition-transform"
      [class.w-12]="size === 'md'"
      [class.h-12]="size === 'md'"
      [class.w-9]="size === 'sm'"
      [class.h-9]="size === 'sm'"
      [class.opacity-35]="locked"
      [class.grayscale]="locked">
      <!-- Hexagon outer glow shell -->
      <div
        class="absolute inset-0 hex"
        [style.background]="locked ? '#262b32' : badge.auraColorHex"
        [style.filter]="locked ? 'none' : 'drop-shadow(0 0 8px ' + badge.auraColorHex + '88)'"></div>
      <!-- Inner iron hexagon -->
      <div
        class="absolute inset-[2px] hex flex items-center justify-center"
        [style.background]="locked ? '#0f1114' : 'radial-gradient(circle, ' + badge.auraColorHex + '30 0%, #0f1114 85%)'">
        @switch (badge.category) {
          @case ('Timer') {
            <svg [attr.width]="size === 'sm' ? 15 : 21" [attr.height]="size === 'sm' ? 15 : 21" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#555d69' : badge.auraColorHex" stroke-width="2.2">
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 2.5" />
              <path d="M9 2h6" />
            </svg>
          }
          @case ('Symmetry') {
            <svg [attr.width]="size === 'sm' ? 15 : 21" [attr.height]="size === 'sm' ? 15 : 21" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#555d69' : badge.auraColorHex" stroke-width="2.2">
              <polygon points="12 2 20.5 7 20.5 17 12 22 3.5 17 3.5 7" />
              <polygon points="12 6.5 16.8 9.2 16.8 14.8 12 17.5 7.2 14.8 7.2 9.2" opacity="0.65" />
            </svg>
          }
          @case ('Streak') {
            <svg [attr.width]="size === 'sm' ? 15 : 21" [attr.height]="size === 'sm' ? 15 : 21" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#555d69' : badge.auraColorHex" stroke-width="2.2">
              <path d="M12 2c1 4-2 6-2 10a4 4 0 0 0 8 0c0-3-2-5-2-7 3 2 5 5 5 9a9 9 0 1 1-18 0c0-4 3-8 9-12Z" />
            </svg>
          }
          @default {
            @if (badge.svgIconKey.includes('back')) {
              <svg [attr.width]="size === 'sm' ? 15 : 21" [attr.height]="size === 'sm' ? 15 : 21" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#555d69' : badge.auraColorHex" stroke-width="2.1">
                <path d="M4 6l5 3v9l-4-3V6Z" />
                <path d="M20 6l-5 3v9l4-3V6Z" />
                <path d="M12 4v16" />
              </svg>
            } @else if (badge.svgIconKey.includes('legs')) {
              <svg [attr.width]="size === 'sm' ? 15 : 21" [attr.height]="size === 'sm' ? 15 : 21" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#555d69' : badge.auraColorHex" stroke-width="2.1">
                <path d="M6 4h12l-2 8-1 8h-2l-1-7-1 7H9l-1-8-2-8Z" />
              </svg>
            } @else {
              <svg [attr.width]="size === 'sm' ? 15 : 21" [attr.height]="size === 'sm' ? 15 : 21" viewBox="0 0 24 24" fill="none" [attr.stroke]="locked ? '#555d69' : badge.auraColorHex" stroke-width="2.2">
                <path d="M12 2 4 5v6c0 5.5 3.4 9.7 8 11 4.6-1.3 8-5.5 8-11V5l-8-3Z" />
                <path d="M7.5 10.5c2.2 1.8 6.8 1.8 9 0" />
                <path d="M12 6.5v9" />
              </svg>
            }
          }
        }
      </div>
    </div>
  `,
})
export class BadgeIconComponent {
  @Input({ required: true }) badge!: UnlockedBadgeDto;
  @Input() locked = false;
  @Input() size: 'sm' | 'md' = 'md';
}
