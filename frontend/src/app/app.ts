import { Component, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/services/auth.service';
import { OfflineWorkoutStore } from './core/services/offline-workout.store';
import { I18nService } from './core/services/i18n.service';
import { QuestNotificationService } from './core/services/quest-notification.service';
import { UserSettingsService } from './core/services/user-settings.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
})
export class App {
  readonly auth = inject(AuthService);
  readonly offlineStore = inject(OfflineWorkoutStore);
  readonly i18n = inject(I18nService);
  readonly questNotifications = inject(QuestNotificationService);
  readonly settings = inject(UserSettingsService);

  constructor() {
    effect(() => {
      if (this.auth.userRole() === 'Athlete') {
        this.questNotifications.refresh();
      } else {
        this.questNotifications.reset();
      }
    });
  }
}
