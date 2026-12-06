import { Injectable, signal } from '@angular/core';
import { CompleteWorkoutRequest, ExerciseMuscleMappingDto, PreviousSetDto } from '../models/gymrpg.models';

export interface ActiveSetRow {
  setOrder: number;
  weightKg: number;
  reps: number;
  executionSec: number;
  restTakenSec: number;
  completed: boolean;
  previousWeightKg?: number;
  previousReps?: number;
  previousVolume?: number;
}

export interface ActiveExerciseItem {
  exerciseId: string;
  exerciseName: string;
  description: string;
  effortCoeff: number;
  restSec: number;
  isTimed: boolean;
  svgMapKey: string;
  muscleGroups: ExerciseMuscleMappingDto[];
  previousSets: PreviousSetDto[];
  sets: ActiveSetRow[];
  swappedFromName?: string;
}

export interface ActiveWorkoutDraft {
  userId: string;
  templateId?: string | null;
  name: string;
  startedAtUtc: string;
  selectedExerciseIndex: number;
  exercises: ActiveExerciseItem[];
  lastSavedAtIso: string;
}

const ACTIVE_DRAFT_KEY = 'gymrpg_active_workout_draft_v1';
const PENDING_SYNC_KEY = 'gymrpg_pending_sync_workouts_v1';

/**
 * Gestionează reziliența Offline-First în sala de fitness (CNF4).
 * Persista sincron fiecare serie în localStorage și menține o coadă de sincronizare
 * pentru sesiunile finalizate fără semnal.
 */
@Injectable({ providedIn: 'root' })
export class OfflineWorkoutStore {
  readonly isOnline = signal<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  readonly pendingCount = signal<number>(this.getPendingSubmissions().length);
  readonly lastSavedAt = signal<string | null>(null);

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.isOnline.set(true));
      window.addEventListener('offline', () => this.isOnline.set(false));
    }
  }

  saveDraft(draft: ActiveWorkoutDraft): void {
    const updated: ActiveWorkoutDraft = {
      ...draft,
      lastSavedAtIso: new Date().toISOString(),
    };
    localStorage.setItem(ACTIVE_DRAFT_KEY, JSON.stringify(updated));
    this.lastSavedAt.set(updated.lastSavedAtIso);
  }

  loadDraft(userId: string): ActiveWorkoutDraft | null {
    try {
      const raw = localStorage.getItem(ACTIVE_DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ActiveWorkoutDraft;
      if (parsed.userId !== userId) return null;
      this.lastSavedAt.set(parsed.lastSavedAtIso);
      return parsed;
    } catch {
      return null;
    }
  }

  clearDraft(): void {
    localStorage.removeItem(ACTIVE_DRAFT_KEY);
    this.lastSavedAt.set(null);
  }

  enqueuePendingSubmission(payload: CompleteWorkoutRequest): void {
    const queue = this.getPendingSubmissions();
    queue.push(payload);
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(queue));
    this.pendingCount.set(queue.length);
  }

  getPendingSubmissions(): CompleteWorkoutRequest[] {
    try {
      const raw = localStorage.getItem(PENDING_SYNC_KEY);
      return raw ? (JSON.parse(raw) as CompleteWorkoutRequest[]) : [];
    } catch {
      return [];
    }
  }

  shiftPendingSubmission(): void {
    const queue = this.getPendingSubmissions();
    queue.shift();
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(queue));
    this.pendingCount.set(queue.length);
  }
}
