import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { ActiveWorkoutComponent } from './active-workout.component';
import { ActiveWorkoutDraft } from '../../core/services/offline-workout.store';
import { TimerService } from '../../core/services/timer.service';

describe('ActiveWorkoutComponent - Execution Focus Pop-Out', () => {
  const createDraft = (): ActiveWorkoutDraft => ({
    userId: 'user-1',
    templateId: 'tpl-1',
    name: 'Push Day',
    startedAtUtc: new Date().toISOString(),
    selectedExerciseIndex: 0,
    lastSavedAtIso: new Date().toISOString(),
    exercises: [
      {
        exerciseId: 'ex-1',
        exerciseName: 'Împins cu bara la bancă orizontală',
        description: 'Exercițiu compus pentru piept.',
        effortCoeff: 1.25,
        restSec: 90,
        isTimed: false,
        svgMapKey: 'chest_barbell',
        muscleGroups: [
          { muscleGroupId: 1, code: 'CHEST', name: 'Piept', svgZoneCode: 'chest', isPrimary: true, activationWeight: 1 },
          { muscleGroupId: 4, code: 'SHOULDERS', name: 'Umeri', svgZoneCode: 'shoulders', isPrimary: false, activationWeight: 0.4 },
        ],
        previousSets: [],
        sets: [
          { setOrder: 1, setType: 'working', weightKg: 80, reps: 8, executionSec: 28, restTakenSec: 90, completed: false },
          { setOrder: 2, setType: 'working', weightKg: 80, reps: 8, executionSec: 28, restTakenSec: 90, completed: false },
        ],
      },
    ],
  });

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ActiveWorkoutComponent],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  afterEach(() => {
    TestBed.inject(TimerService).reset();
  });

  it('opens pop-out on execution, supports +10s and minimize, and returns to normal on rest', () => {
    const fixture = TestBed.createComponent(ActiveWorkoutComponent);
    const comp = fixture.componentInstance;
    const timer = TestBed.inject(TimerService);

    comp.draft.set(createDraft());
    fixture.detectChanges();

    expect(comp.showExecutionPopout()).toBe(false);

    // Start work set -> pop-out opens automatically
    comp.startActiveExecution();
    fixture.detectChanges();

    expect(timer.mode()).toBe('execution');
    expect(comp.showExecutionPopout()).toBe(true);
    expect(comp.repPaceInfo()?.totalReps).toBe(8);
    expect(comp.repPaceInfo()?.secPerRep).toBe(3.5);

    // Extend execution time by +10s mid-set
    const beforeTarget = timer.targetExecutionSec();
    timer.adjustExecutionTime(10);
    expect(timer.targetExecutionSec()).toBe(beforeTarget + 10);
    expect(comp.showExecutionPopout()).toBe(true);

    // User can minimize and re-open during execution
    comp.minimizeExecutionPopout();
    fixture.detectChanges();
    expect(comp.showExecutionPopout()).toBe(false);

    comp.onMiniTimerClick();
    fixture.detectChanges();
    expect(comp.showExecutionPopout()).toBe(true);

    // Finish active set from pop-out -> logs set, starts rest, and collapses pop-out back to normal
    comp.finishActiveSetFromPopout();
    fixture.detectChanges();

    expect(comp.currentExercise()?.sets[0].completed).toBe(true);
    expect(timer.mode()).toBe('rest');
    expect(comp.showExecutionPopout()).toBe(false);

    // When transitioning from rest back into execution (next set), pop-out automatically re-opens
    comp.minimizeExecutionPopout();
    timer.skipPhase(comp.calculatedExecutionSec(), comp.currentRestSec());
    fixture.detectChanges();

    expect(timer.mode()).toBe('execution');
    expect(comp.showExecutionPopout()).toBe(true);

    // Finishing the final set stops timer and returns to normal
    comp.finishActiveSetFromPopout();
    fixture.detectChanges();

    expect(comp.currentExercise()?.sets[1].completed).toBe(true);
    expect(timer.mode()).toBe('idle');
    expect(comp.showExecutionPopout()).toBe(false);
  });
});
