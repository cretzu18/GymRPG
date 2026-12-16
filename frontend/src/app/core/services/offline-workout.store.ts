import { Injectable, signal } from '@angular/core';
import { CompleteWorkoutRequest, ExerciseMuscleMappingDto, PreviousSetDto } from '../models/gymrpg.models';

export type SetType = 'working' | 'warmup' | 'failure';

export interface ActiveSetRow {
  setOrder: number;
  setType?: SetType;
  weightKg: number;
  reps: number;
  executionSec: number;
  restTakenSec: number;
  completed: boolean;
  previousWeightKg?: number;
  previousReps?: number;
  previousExecutionSec?: number;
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

interface PendingWorkoutItem {
  userId: string;
  payload: CompleteWorkoutRequest;
}

const ACTIVE_DRAFT_KEY_PREFIX = 'gymrpg_active_workout_draft_v2_';
const LEGACY_ACTIVE_DRAFT_KEY = 'gymrpg_active_workout_draft_v1';
const PENDING_SYNC_KEY = 'gymrpg_pending_sync_workouts_v2';
const LEGACY_PENDING_SYNC_KEY = 'gymrpg_pending_sync_workouts_v1';

/**
 * Gestionează reziliența Offline-First în sala de fitness (CNF4).
 * Persista sincron fiecare serie în localStorage și menține o coadă de sincronizare
 * izolată per userId pentru sesiunile finalizate fără semnal.
 */
@Injectable({ providedIn: 'root' })
export class OfflineWorkoutStore {
  private currentUserId: string | null = null;

  readonly isOnline = signal<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  readonly pendingCount = signal<number>(0);
  readonly lastSavedAt = signal<string | null>(null);

  constructor() {
    if (typeof localStorage !== 'undefined') {
      // Curăță formatele vechi fără izolare per userId pentru a preveni scurgerea între conturi
      localStorage.removeItem(LEGACY_PENDING_SYNC_KEY);
      localStorage.removeItem(LEGACY_ACTIVE_DRAFT_KEY);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.isOnline.set(true));
      window.addEventListener('offline', () => this.isOnline.set(false));
    }
  }

  setCurrentUser(userId: string | null): void {
    this.currentUserId = userId;
    if (!userId) {
      this.pendingCount.set(0);
      this.lastSavedAt.set(null);
      return;
    }
    this.pendingCount.set(this.getPendingSubmissions(userId).length);
  }

  saveDraft(draft: ActiveWorkoutDraft): void {
    const updated: ActiveWorkoutDraft = {
      ...draft,
      lastSavedAtIso: new Date().toISOString(),
    };
    const key = this.draftKey(draft.userId);
    if (!key) return;
    localStorage.setItem(key, JSON.stringify(updated));
    this.lastSavedAt.set(updated.lastSavedAtIso);
  }

  loadDraft(userId: string): ActiveWorkoutDraft | null {
    try {
      const key = this.draftKey(userId);
      if (!key) return null;
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ActiveWorkoutDraft;
      if (parsed.userId !== userId) return null;
      this.lastSavedAt.set(parsed.lastSavedAtIso);
      return parsed;
    } catch {
      return null;
    }
  }

  clearDraft(userId?: string): void {
    const key = this.draftKey(userId ?? this.currentUserId ?? '');
    if (key) {
      localStorage.removeItem(key);
    }
    this.lastSavedAt.set(null);
  }

  private draftKey(userId: string): string | null {
    return userId ? `${ACTIVE_DRAFT_KEY_PREFIX}${userId}` : null;
  }

  enqueuePendingSubmission(userId: string, payload: CompleteWorkoutRequest): void {
    const all = this.readAllPending();
    all.push({ userId, payload });
    this.writeAllPending(all);
    this.pendingCount.set(all.filter((x) => x.userId === (this.currentUserId ?? userId)).length);
  }

  getPendingSubmissions(userId: string): CompleteWorkoutRequest[] {
    if (!userId) return [];
    return this.readAllPending()
      .filter((item) => item.userId === userId)
      .map((item) => item.payload);
  }

  shiftPendingSubmission(userId: string): void {
    const all = this.readAllPending();
    const idx = all.findIndex((item) => item.userId === userId);
    if (idx >= 0) {
      all.splice(idx, 1);
      this.writeAllPending(all);
    }
    this.pendingCount.set(all.filter((x) => x.userId === (this.currentUserId ?? userId)).length);
  }

  private readAllPending(): PendingWorkoutItem[] {
    try {
      const raw = localStorage.getItem(PENDING_SYNC_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as PendingWorkoutItem[];
      return Array.isArray(parsed)
        ? parsed.filter((x) => typeof x?.userId === 'string' && x.userId.length > 0 && !!x.payload)
        : [];
    } catch {
      return [];
    }
  }

  private writeAllPending(items: PendingWorkoutItem[]): void {
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(items));
  }
}
