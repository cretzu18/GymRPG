import { Injectable, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { PersonalQuestDto } from '../models/gymrpg.models';

@Injectable({ providedIn: 'root' })
export class QuestNotificationService {
  private readonly api = inject(ApiService);
  private readonly _unclaimedCount = signal(0);

  readonly unclaimedCount = this._unclaimedCount.asReadonly();

  syncFromQuests(quests: PersonalQuestDto[]): void {
    const count = quests.filter((q) => q.isCompleted && !q.isRewardClaimed).length;
    this._unclaimedCount.set(count);
  }

  increment(by = 1): void {
    if (by <= 0) return;
    this._unclaimedCount.update((c) => c + by);
  }

  refresh(): void {
    this.api.getDashboard().subscribe({
      next: (dash) => this.syncFromQuests(dash.quests),
      error: () => {},
    });
  }

  reset(): void {
    this._unclaimedCount.set(0);
  }
}
