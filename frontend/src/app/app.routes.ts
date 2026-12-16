import { Routes } from '@angular/router';
import { authGuard, guestGuard, roleGuard } from './core/guards/auth.guard';
import { LoginComponent } from './features/auth/login.component';

export const routes: Routes = [
  { path: 'login', component: LoginComponent, canActivate: [guestGuard] },
  {
    path: 'dashboard',
    loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
    canActivate: [roleGuard(['Athlete'])],
  },
  {
    path: 'workout',
    loadComponent: () => import('./features/workout/active-workout.component').then((m) => m.ActiveWorkoutComponent),
    canActivate: [roleGuard(['Athlete'])],
  },
  {
    path: 'workout/:templateId',
    loadComponent: () => import('./features/workout/active-workout.component').then((m) => m.ActiveWorkoutComponent),
    canActivate: [roleGuard(['Athlete'])],
  },
  {
    path: 'profile',
    loadComponent: () => import('./features/profile/profile.component').then((m) => m.ProfileComponent),
    canActivate: [roleGuard(['Athlete'])],
  },
  {
    path: 'leaderboard',
    loadComponent: () => import('./features/leaderboard/leaderboard.component').then((m) => m.LeaderboardComponent),
    canActivate: [authGuard],
  },
  {
    path: 'trainer',
    loadComponent: () => import('./features/trainer/trainer.component').then((m) => m.TrainerComponent),
    canActivate: [roleGuard(['Trainer', 'Admin'])],
  },
  {
    path: 'admin',
    loadComponent: () => import('./features/admin/admin-exercises.component').then((m) => m.AdminExercisesComponent),
    canActivate: [roleGuard(['Admin'])],
  },
  {
    path: 'settings',
    loadComponent: () => import('./features/settings/settings.component').then((m) => m.SettingsComponent),
    canActivate: [authGuard],
  },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' },
];
