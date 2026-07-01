import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { GameBar } from '../components/GameBar';
import { GameOverlay } from '../components/GameOverlay';
import { GameSetup } from '../components/GameSetup';
import {
  CORRECT_FEEDBACK_DELAY_MS,
  DEFAULT_FEEDBACK_POLICY,
  GAME_SEED,
  NEXT_QUESTION_UI_DELAY_MS,
  VALIDATION_UI_DELAY_MS,
  WRONG_FEEDBACK_DELAY_MS,
} from '../config/game';
import { loadCountryDataset } from '../data/categories/countries';
import { resolveClickedCountryIdForPool } from '../data/playablePools';
import type { CountryDataset } from '../data/types';
import { createFeedbackView } from '../features/feedback/feedback';
import type { MapAnswerInput, VisualChoiceAnswerInput } from '../features/game/answer';
import { evaluateQuestionAnswer } from '../features/game/answer';
import {
  advanceRound,
  applyAnswer,
  createCountryGame,
  createInitialGameState,
  clickedPointFromSelection,
  elapsedGameSeconds,
  expireGame,
  exitGame,
  feedbackTargetPointFromAnswer,
  remainingGameSeconds,
  selectAnswer,
  selectedCountryIdFromSelection,
  shouldConfirmExit,
  type GameConfig,
  type GameState,
} from '../features/game/gameState';
import {
  appendSessionSummaryForGameState,
  clearSavedGameState,
  restoreGameState,
  restoreSetupPreferences,
  saveGameState,
  saveSetupPreferences,
} from '../features/game/gamePersistence';
import type { SetupDraft } from '../features/game/sessionPolicies';
import { formatDistanceKm } from '../lib/geo/countryGeometry';

const CountryMap = lazy(() =>
  import('../features/map/CountryMap').then(({ CountryMap: MapComponent }) => ({
    default: MapComponent,
  })),
);

function currentMonotonicMs(): number {
  return performance.timeOrigin + performance.now();
}

function submitSelection(state: GameState, dataset: CountryDataset, submittedAtMs: number): {
  state: GameState;
  message: string | null;
} {
  if (state.status !== 'answer-pending' || !state.currentRound || !state.selection) {
    return { state, message: null };
  }

  const evaluated = evaluateQuestionAnswer(
    state.selection,
    state.currentRound,
    dataset,
    state.config.textValidationPolicy,
    submittedAtMs,
  );
  if (!evaluated.committed) {
    return { state, message: evaluated.message };
  }

  return {
    state: applyAnswer(
      state,
      evaluated,
      evaluated.submittedAtMs,
    ),
    message: null,
  };
}

function commitAnswerIfPossible(
  state: GameState,
  dataset: CountryDataset,
  submittedAtMs: number,
): GameState {
  return submitSelection(state, dataset, submittedAtMs).state;
}

function createInitialSessionSeed(): string {
  if (window.__GEOGRAPHY_APP_E2E_SEED__) {
    return `${GAME_SEED}:${window.__GEOGRAPHY_APP_E2E_SEED__}`;
  }
  const entropy = globalThis.crypto?.randomUUID?.()
    ?? `${Date.now().toString(36)}-${Math.floor(currentMonotonicMs()).toString(36)}`;
  return `${GAME_SEED}:${entropy}`;
}

function shouldRevealCorrectAfterMistake(state: GameState): boolean {
  return window.__GEOGRAPHY_APP_FEEDBACK_POLICY__?.showCorrectAfterMistake
    ?? state.config.revealCorrectAfterMistake
    ?? DEFAULT_FEEDBACK_POLICY.showCorrectAfterMistake;
}

function gameStatusNeedsMapSelection(state: GameState): boolean {
  return state.currentRound?.answerKind === 'map-selection';
}

function resetSelectionForEmptyText(state: GameState): GameState {
  if (state.status !== 'answer-pending' || state.currentRound?.answerKind !== 'text-input') {
    return state;
  }
  return {
    ...state,
    status: 'question-active',
    selection: null,
  };
}

function needsPreValidationTargetCue(state: GameState): boolean {
  return Boolean(
    state.currentRound &&
    state.currentRound.answerKind !== 'map-selection' &&
    state.currentRound.promptRenderer === 'entity-name',
  );
}

export function App() {
  const [dataset, setDataset] = useState<CountryDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const restoreAttemptedRef = useRef(false);
  const [gameState, setGameState] = useState(createInitialGameState);
  const [latestSetupDraft, setLatestSetupDraft] = useState<Partial<SetupDraft> | null>(
    () => restoreSetupPreferences(window.localStorage),
  );
  const [clockNow, setClockNow] = useState(Date.now);
  const [isValidating, setIsValidating] = useState(false);
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const [textAnswer, setTextAnswer] = useState('');
  const [validationMessage, setValidationMessage] = useState<string | null>(null);
  const validationTimerRef = useRef<number | null>(null);
  const pendingValidationSubmittedAtRef = useRef<number | null>(null);
  const advanceTimerRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const isValidatingRef = useRef(false);
  const isAdvancingRef = useRef(false);
  const completedSummaryKeysRef = useRef<Set<string>>(new Set());
  const resumeValidationOnExitCancelRef = useRef(false);
  const resumeAdvanceOnExitCancelRef = useRef(false);
  const resumeAutoAdvanceOnExitCancelRef = useRef(false);
  const setupFocusPendingRef = useRef(false);
  const exitButtonRef = useRef<HTMLButtonElement | null>(null);
  const keepPlayingButtonRef = useRef<HTMLButtonElement | null>(null);
  const exitDialogRef = useRef<HTMLElement | null>(null);

  const clearInteractionTimers = useCallback(() => {
    if (validationTimerRef.current !== null) {
      window.clearTimeout(validationTimerRef.current);
      validationTimerRef.current = null;
    }
    pendingValidationSubmittedAtRef.current = null;
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    isValidatingRef.current = false;
    isAdvancingRef.current = false;
    resumeValidationOnExitCancelRef.current = false;
    resumeAdvanceOnExitCancelRef.current = false;
    resumeAutoAdvanceOnExitCancelRef.current = false;
    setIsValidating(false);
    setIsAdvancing(false);
  }, []);

  const pauseTransientActionForExit = useCallback(() => {
    if (validationTimerRef.current !== null) {
      window.clearTimeout(validationTimerRef.current);
      validationTimerRef.current = null;
      resumeValidationOnExitCancelRef.current = true;
      isValidatingRef.current = false;
      setIsValidating(false);
    }
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
      resumeAdvanceOnExitCancelRef.current = true;
      isAdvancingRef.current = false;
      setIsAdvancing(false);
    }
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
      resumeAutoAdvanceOnExitCancelRef.current = true;
    }
  }, []);

  useEffect(() => () => clearInteractionTimers(), [clearInteractionTimers]);

  useEffect(() => {
    let cancelled = false;

    void loadCountryDataset()
      .then((loadedDataset) => {
        if (!cancelled) {
          setDataset(loadedDataset);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Map entity data failed to load.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (!dataset || restoreAttemptedRef.current) {
      return;
    }

    restoreAttemptedRef.current = true;
    const restored = restoreGameState(window.localStorage, dataset.records, currentMonotonicMs());
    if (restored) {
      const timer = window.setTimeout(() => setGameState(restored), 0);
      return () => window.clearTimeout(timer);
    }
  }, [dataset]);

  useEffect(() => {
    if (!dataset || !restoreAttemptedRef.current) {
      return;
    }

    saveGameState(window.localStorage, gameState, currentMonotonicMs());
  }, [dataset, gameState]);

  useEffect(() => {
    appendSessionSummaryForGameState(
      window.localStorage,
      gameState,
      completedSummaryKeysRef.current,
      currentMonotonicMs(),
      Date.now(),
    );
  }, [gameState]);

  const currentTarget = gameState.currentRound && dataset
    ? dataset.recordsById.get(gameState.currentRound.targetCountryId)
    : undefined;
  const feedback = useMemo(() => {
    if (!gameState.lastAnswer || !currentTarget) {
      return null;
    }
    return createFeedbackView(gameState.lastAnswer, currentTarget);
  }, [currentTarget, gameState.lastAnswer]);
  const remainingSeconds = remainingGameSeconds(gameState, clockNow);
  const elapsedSeconds = elapsedGameSeconds(gameState, clockNow);
  const selectedPointLabel = (() => {
    if (
      !gameState.lastAnswer ||
      gameState.lastAnswer.isCorrect ||
      typeof gameState.lastAnswer.distanceKm !== 'number' ||
      !shouldRevealCorrectAfterMistake(gameState)
    ) {
      return undefined;
    }

    const distanceLabel = `${formatDistanceKm(gameState.lastAnswer.distanceKm)} away`;
    const clickedCountry = gameState.lastAnswer.clickedCountryId && dataset
      ? dataset.recordsById.get(gameState.lastAnswer.clickedCountryId)
      : undefined;

    return clickedCountry
      ? `${clickedCountry.displayName} · ${distanceLabel}`
      : distanceLabel;
  })();
  const showCorrectAfterMistake = shouldRevealCorrectAfterMistake(gameState);
  const targetCueId = needsPreValidationTargetCue(gameState)
    ? currentTarget?.id
    : undefined;

  const startGame = useCallback(
    (config: GameConfig, draft?: SetupDraft) => {
      if (!dataset) {
        return;
      }
      clearInteractionTimers();
      clearSavedGameState(window.localStorage);
      setTextAnswer('');
      setValidationMessage(null);
      if (draft) {
        saveSetupPreferences(window.localStorage, draft, Date.now());
        setLatestSetupDraft(draft);
      }
      setGameState(
        createCountryGame(
          dataset,
          createInitialSessionSeed(),
          config,
          currentMonotonicMs(),
        ),
      );
      setClockNow(currentMonotonicMs());
    },
    [clearInteractionTimers, dataset],
  );

  const handleMapSelection = useCallback(
    (input: MapAnswerInput) => {
      if (!dataset || isValidatingRef.current || isAdvancingRef.current) {
        return;
      }

      setGameState((current) => {
        if (!gameStatusNeedsMapSelection(current)) {
          return current;
        }
        const resolvedInput: MapAnswerInput = {
          ...input,
          kind: 'map-selection',
          clickedCountryId: resolveClickedCountryIdForPool(
            input.clickedCountryId,
            dataset.recordsById,
            current.config.poolId,
          ),
        };
        const selected = selectAnswer(current, resolvedInput);
        return selected.config.autoSubmit
          ? commitAnswerIfPossible(selected, dataset, currentMonotonicMs())
          : selected;
      });
    },
    [dataset],
  );

  const handleTextAnswerChange = useCallback((value: string) => {
    setTextAnswer(value);
    setValidationMessage(null);
    setGameState((current) => {
      if (current.currentRound?.answerKind !== 'text-input') {
        return current;
      }
      if (value.trim().length === 0) {
        return resetSelectionForEmptyText(current);
      }
      return selectAnswer(current, { kind: 'text-input', value });
    });
  }, []);

  const handleVisualChoiceSelect = useCallback((choice: VisualChoiceAnswerInput) => {
    setValidationMessage(null);
    setGameState((current) => {
      if (current.currentRound?.answerKind !== 'visual-choice') {
        return current;
      }
      return selectAnswer(current, choice);
    });
  }, []);

  const validateSelection = useCallback(() => {
    if (!dataset || gameState.status !== 'answer-pending' || isValidatingRef.current) {
      return;
    }
    const submittedAtMs = pendingValidationSubmittedAtRef.current ?? currentMonotonicMs();
    pendingValidationSubmittedAtRef.current = submittedAtMs;
    isValidatingRef.current = true;
    setIsValidating(true);
    validationTimerRef.current = window.setTimeout(() => {
      validationTimerRef.current = null;
      setGameState((current) => {
        const submitted = submitSelection(
          current,
          dataset,
          pendingValidationSubmittedAtRef.current ?? currentMonotonicMs(),
        );
        setValidationMessage(submitted.message);
        return submitted.state;
      });
      pendingValidationSubmittedAtRef.current = null;
      isValidatingRef.current = false;
      setIsValidating(false);
    }, VALIDATION_UI_DELAY_MS);
  }, [dataset, gameState.status]);

  const continueToNextRound = useCallback(() => {
    if (gameState.status !== 'ready-for-next' || isAdvancingRef.current) {
      return;
    }
    isAdvancingRef.current = true;
    setIsAdvancing(true);
    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      setTextAnswer('');
      setValidationMessage(null);
      setGameState((current) => advanceRound(current, currentMonotonicMs()));
      isAdvancingRef.current = false;
      setIsAdvancing(false);
    }, NEXT_QUESTION_UI_DELAY_MS);
  }, [gameState.status]);

  const restartGame = useCallback(() => {
    if (!dataset) {
      return;
    }
      clearInteractionTimers();
      setTextAnswer('');
      setValidationMessage(null);
      setGameState(
        createCountryGame(
          dataset,
          createInitialSessionSeed(),
          gameState.config,
          currentMonotonicMs(),
        ),
      );
      setClockNow(currentMonotonicMs());
    }, [clearInteractionTimers, dataset, gameState.config]);

  const returnToSetup = useCallback(() => {
    clearInteractionTimers();
    clearSavedGameState(window.localStorage);
    setTextAnswer('');
    setValidationMessage(null);
    setGameState(createInitialGameState());
  }, [clearInteractionTimers]);

  const returnToSetupFromExit = useCallback(() => {
    clearInteractionTimers();
    clearSavedGameState(window.localStorage);
    setTextAnswer('');
    setValidationMessage(null);
    setupFocusPendingRef.current = true;
    setGameState(createInitialGameState());
  }, [clearInteractionTimers]);

  const requestExit = useCallback(() => {
    if (!shouldConfirmExit(gameState, {
      isValidating: isValidatingRef.current,
      isAdvancing: isAdvancingRef.current,
      hasPendingAutoAdvance: autoAdvanceTimerRef.current !== null,
    })) {
      returnToSetupFromExit();
      return;
    }
    pauseTransientActionForExit();
    setExitDialogOpen(true);
  }, [gameState, pauseTransientActionForExit, returnToSetupFromExit]);

  const keepPlaying = useCallback(() => {
    setExitDialogOpen(false);
    window.setTimeout(() => exitButtonRef.current?.focus(), 0);
    if (resumeValidationOnExitCancelRef.current) {
      resumeValidationOnExitCancelRef.current = false;
      window.setTimeout(validateSelection, 0);
    }
    if (resumeAdvanceOnExitCancelRef.current) {
      resumeAdvanceOnExitCancelRef.current = false;
      window.setTimeout(continueToNextRound, 0);
    }
    if (resumeAutoAdvanceOnExitCancelRef.current) {
      resumeAutoAdvanceOnExitCancelRef.current = false;
      window.setTimeout(continueToNextRound, 0);
    }
  }, [continueToNextRound, validateSelection]);

  const confirmExit = useCallback(() => {
    resumeValidationOnExitCancelRef.current = false;
    resumeAdvanceOnExitCancelRef.current = false;
    resumeAutoAdvanceOnExitCancelRef.current = false;
    setExitDialogOpen(false);
    void exitGame(gameState, currentMonotonicMs());
    returnToSetupFromExit();
  }, [gameState, returnToSetupFromExit]);

  useEffect(() => {
    if (!exitDialogOpen) {
      return;
    }
    window.setTimeout(() => keepPlayingButtonRef.current?.focus(), 0);
  }, [exitDialogOpen]);

  useEffect(() => {
    if (gameState.status !== 'setup' || !setupFocusPendingRef.current) {
      return;
    }
    setupFocusPendingRef.current = false;
    window.setTimeout(() => {
      const setupStartButton = document.querySelector<HTMLButtonElement>('[data-testid="game-setup"] button[type="submit"]');
      setupStartButton?.focus();
    }, 0);
  }, [gameState.status]);

  useEffect(() => {
    if (gameState.status !== 'ready-for-next' || !gameState.config.autoAdvance) {
      return;
    }

    const delay = gameState.lastAnswer?.isCorrect
      ? CORRECT_FEEDBACK_DELAY_MS
      : WRONG_FEEDBACK_DELAY_MS;
    autoAdvanceTimerRef.current = window.setTimeout(() => {
      autoAdvanceTimerRef.current = null;
      continueToNextRound();
    }, delay);
    return () => {
      if (autoAdvanceTimerRef.current !== null) {
        window.clearTimeout(autoAdvanceTimerRef.current);
        autoAdvanceTimerRef.current = null;
      }
    };
  }, [continueToNextRound, gameState.config.autoAdvance, gameState.lastAnswer, gameState.status]);

  useEffect(() => {
    if (gameState.status === 'setup' || gameState.status === 'complete') {
      return;
    }

    const tick = () => {
      const now = currentMonotonicMs();
      setClockNow(now);
      setGameState((current) => (
        current.deadlineMs !== null && now >= current.deadlineMs
          && !isValidatingRef.current
          ? expireGame(current, now)
          : current
      ));
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [gameState.status]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Enter') {
        return;
      }
      if (exitDialogOpen || isValidatingRef.current || isAdvancingRef.current) {
        return;
      }
      const target = event.target;
      if (
        target instanceof HTMLButtonElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (gameState.status === 'answer-pending') {
        event.preventDefault();
        validateSelection();
      } else if (gameState.status === 'ready-for-next') {
        event.preventDefault();
        continueToNextRound();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [continueToNextRound, exitDialogOpen, gameState.status, validateSelection]);

  if (loadError) {
    return (
      <main className="centered-state">
        <p className="eyebrow">Geography App</p>
        <h1>We could not load the world.</h1>
        <p>{loadError}</p>
        <button
          className="button"
          type="button"
          onClick={() => {
            setLoadError(null);
            setLoadAttempt((value) => value + 1);
          }}
        >
          Try again
        </button>
      </main>
    );
  }

  if (!dataset) {
    return (
      <main className="centered-state" aria-busy="true">
        <div className="loading-globe" aria-hidden="true" />
        <p className="eyebrow">Geography App</p>
        <h1>Preparing the world…</h1>
      </main>
    );
  }

  if (gameState.status === 'setup') {
    return (
      <GameSetup
        playableCount={dataset.manifest.poolCounts.countries}
        records={dataset.records}
        poolCounts={dataset.manifest.poolCounts}
        initialDraft={latestSetupDraft}
        onStart={startGame}
      />
    );
  }

  return (
    <main className="game-shell">
      <section className="map-stage" aria-label="Country and territory map game">
        <Suspense fallback={<div className="map-loading">Loading map renderer…</div>}>
          <CountryMap
            dataset={dataset}
            targetId={gameState.currentRound?.answerKind === 'map-selection'
              ? currentTarget?.id
              : undefined}
            targetCueId={targetCueId}
            focusTargetId={targetCueId}
            focusKey={gameState.currentRound?.id}
            targetPoint={currentTarget?.representativePoint}
            feedbackTargetPoint={feedbackTargetPointFromAnswer(gameState.lastAnswer)}
            correctTargetName={currentTarget?.displayName}
            selectedCountryId={selectedCountryIdFromSelection(gameState.selection)}
            selectedPointLabel={selectedPointLabel}
            selectedPoint={clickedPointFromSelection(gameState.selection)}
            feedbackTone={gameState.lastAnswer?.isCorrect ? 'correct' : gameState.lastAnswer ? 'wrong' : undefined}
            showCorrectAfterMistake={showCorrectAfterMistake}
            showRepresentativePoints={gameState.config.showRepresentativePoints}
            onCountryClick={handleMapSelection}
          />
        </Suspense>

        <GameOverlay
          gameState={gameState}
          elapsedSeconds={elapsedSeconds}
          remainingSeconds={remainingSeconds}
          exitButtonRef={exitButtonRef}
          onExit={requestExit}
        />

        <GameBar
          gameState={gameState}
          question={gameState.currentRound}
          targetName={currentTarget?.displayName}
          promptIconPath={gameState.currentRound?.promptIconPath}
          promptIconFallbackPath={gameState.currentRound?.promptIconFallbackPath}
          feedback={feedback}
          elapsedSeconds={elapsedSeconds}
          isValidating={isValidating}
          isAdvancing={isAdvancing}
          textAnswer={textAnswer}
          validationMessage={validationMessage}
          onValidate={validateSelection}
          onNext={continueToNextRound}
          onRestart={restartGame}
          onConfigure={returnToSetup}
          onTextAnswerChange={handleTextAnswerChange}
          onVisualChoiceSelect={handleVisualChoiceSelect}
        />

        {exitDialogOpen ? (
          <div className="dialog-backdrop" role="presentation">
            <section
              ref={exitDialogRef}
              className="exit-dialog"
              role="dialog"
              tabIndex={-1}
              aria-modal="true"
              aria-labelledby="exit-dialog-title"
              aria-describedby="exit-dialog-body"
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  keepPlaying();
                  return;
                }
                if (event.key === 'Tab') {
                  const focusable = Array.from(
                    exitDialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [],
                  );
                  if (focusable.length === 0) {
                    event.preventDefault();
                    return;
                  }
                  const first = focusable[0];
                  const last = focusable[focusable.length - 1];
                  if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                  } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                  }
                }
              }}
            >
              <h2 id="exit-dialog-title">Exit current game?</h2>
              <p id="exit-dialog-body">
                Your current run will end. Unvalidated selections will not be counted.
              </p>
              <div className="exit-dialog__actions">
                <button
                  ref={keepPlayingButtonRef}
                  className="button button--ghost"
                  type="button"
                  onClick={keepPlaying}
                >
                  Keep playing
                </button>
                <button className="button" type="button" onClick={confirmExit}>
                  Exit game
                </button>
              </div>
            </section>
          </div>
        ) : null}
      </section>
    </main>
  );
}
