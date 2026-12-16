import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { I18nService } from '../../core/services/i18n.service';

@Component({
  selector: 'app-pagination',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (totalPages > 1) {
      <div class="card-inset px-3.5 py-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          [disabled]="currentPage <= 1"
          (click)="goTo(currentPage - 1)"
          class="btn btn-ghost px-3 py-1.5 text-[11px]">
          {{ i18n.t('pag.prev') }}
        </button>

        <div class="text-center leading-tight">
          <div class="font-display font-bold uppercase text-xs text-white tracking-wider">
            {{ i18n.t('pag.page', { page: currentPage, total: totalPages }) }}
          </div>
          <div class="text-[10px] text-iron-400">
            {{ i18n.t('pag.range', { from: rangeFrom, to: rangeTo, total: totalItems }) }}
          </div>
        </div>

        <button
          type="button"
          [disabled]="currentPage >= totalPages"
          (click)="goTo(currentPage + 1)"
          class="btn btn-ghost px-3 py-1.5 text-[11px]">
          {{ i18n.t('pag.next') }}
        </button>
      </div>
    }
  `,
})
export class PaginationComponent {
  readonly i18n = inject(I18nService);

  @Input({ required: true }) totalItems = 0;
  @Input({ required: true }) pageSize = 4;
  @Input({ required: true }) currentPage = 1;
  @Output() pageChange = new EventEmitter<number>();

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.totalItems / Math.max(1, this.pageSize)));
  }

  get rangeFrom(): number {
    if (this.totalItems === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  get rangeTo(): number {
    return Math.min(this.totalItems, this.currentPage * this.pageSize);
  }

  goTo(page: number): void {
    const clamped = Math.max(1, Math.min(this.totalPages, page));
    if (clamped !== this.currentPage) {
      this.pageChange.emit(clamped);
    }
  }
}
