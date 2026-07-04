import type { FormEvent } from 'react';

import type { FeedbackView } from '../features/feedback/feedback';
import {
  answeredCountForDisplay,
  getInteractionState,
  type GameState,
} from '../features/game/gameState';
import type { AnswerResult, VisualChoiceAnswerInput } from '../features/game/answer';
import type { Question, VisualChoiceOption } from '../features/game/questions';
import { publicAssetUrl } from '../lib/assets/publicAssetUrl';
import { formatDuration } from '../lib/time/formatDuration';

interface GameBarProps {
  gameState: GameState;
  question: Question | null;
  targetName?: string;
  promptIconPath?: string;
  promptIconFallbackPath?: string;
  feedback: FeedbackView | null;
  elapsedSeconds: number;
  isValidating: boolean;
  isAdvancing: boolean;
  textAnswer: string;
  validationMessage: string | null;
  onValidate: () => void;
  onNext: () => void;
  onRestart: () => void;
  onConfigure: () => void;
  onTextAnswerChange: (value: string) => void;
  onVisualChoiceSelect: (choice: VisualChoiceAnswerInput) => void;
}

function endMessage(state: GameState): string {
  switch (state.endReason) {
    case 'time-expired':
      return 'Time is up.';
    case 'sudden-death':
      return 'Sudden death ended on the first mistake.';
    case 'all-places-complete':
      return 'Every available place was completed.';
    case 'explicit-exit':
      return 'Game exited.';
    default:
      return 'Series complete.';
  }
}

function passiveStatus(question: Question | null): string {
  switch (question?.answerKind) {
    case 'text-input':
      return 'Type the capital';
    case 'visual-choice':
      return 'Choose a flag';
    default:
      return 'Click the country on the map';
  }
}

function willFinish(state: GameState): boolean {
  return !state.config.cyclesPool && state.roundIndex >= state.totalRounds - 1;
}

function firstTextAnswer(question: Question | null): string | undefined {
  return question?.textAnswerCandidates?.[0]?.labels[0];
}

function visualChoiceFeedbackKind(
  option: VisualChoiceOption,
  answer: AnswerResult | null,
): 'selected-correct' | 'selected-wrong' | 'correct-answer' | undefined {
  if (!answer || answer.answerKind !== 'visual-choice') {
    return undefined;
  }
  if (answer.isCorrect && option.id === answer.selectedOptionId) {
    return 'selected-correct';
  }
  if (!answer.isCorrect && option.id === answer.selectedOptionId) {
    return 'selected-wrong';
  }
  if (!answer.isCorrect && option.entityId === answer.targetCountryId) {
    return 'correct-answer';
  }
  return undefined;
}

function FlagImage({
  option,
  optionIndex,
  optionCount,
  selected,
  feedbackKind,
  onSelect,
}: {
  option: VisualChoiceOption;
  optionIndex: number;
  optionCount: number;
  selected: boolean;
  feedbackKind?: 'selected-correct' | 'selected-wrong' | 'correct-answer';
  onSelect: (choice: VisualChoiceAnswerInput) => void;
}) {
  const flagUrl = publicAssetUrl(option.flagPath);
  const fallbackUrl = publicAssetUrl(option.fallbackIconPath);
  const feedbackLabel = feedbackKind === 'selected-wrong'
    ? `Your choice: ${option.label}`
    : feedbackKind === 'correct-answer'
      ? `Correct: ${option.label}`
      : feedbackKind === 'selected-correct'
        ? 'Correct'
        : undefined;

  return (
    <button
      className={[
        'flag-choice',
        selected ? 'flag-choice--selected' : '',
        feedbackKind ? `flag-choice--${feedbackKind}` : '',
      ].filter(Boolean).join(' ')}
      type="button"
      aria-pressed={selected}
      onClick={() => onSelect({
        kind: 'visual-choice',
        optionId: option.id,
      })}
    >
      <img
        src={flagUrl}
        alt=""
        aria-hidden="true"
        onError={(event) => {
          if (event.currentTarget.dataset.fallbackApplied !== 'true') {
            event.currentTarget.dataset.fallbackApplied = 'true';
            event.currentTarget.src = fallbackUrl;
          } else {
            event.currentTarget.style.visibility = 'hidden';
          }
        }}
      />
      <span className="sr-only">Flag option {optionIndex + 1} of {optionCount}</span>
      {feedbackLabel ? (
        <span className="flag-choice__feedback" data-testid="flag-choice-feedback">
          {feedbackLabel}
        </span>
      ) : null}
    </button>
  );
}

export function GameBar({
  gameState,
  question,
  targetName,
  promptIconPath,
  promptIconFallbackPath,
  feedback,
  elapsedSeconds,
  isValidating,
  isAdvancing,
  textAnswer,
  validationMessage,
  onValidate,
  onNext,
  onRestart,
  onConfigure,
  onTextAnswerChange,
  onVisualChoiceSelect,
}: GameBarProps) {
  const interactionState = getInteractionState(gameState, { isValidating, isAdvancing });
  const canValidate = gameState.status === 'answer-pending' && !isValidating;
  const canAdvance = gameState.status === 'ready-for-next' && !isAdvancing;
  const gameComplete = gameState.status === 'complete';
  const answeredCount = answeredCountForDisplay(gameState);
  const targetFlagUrl = !gameComplete && promptIconPath
    ? publicAssetUrl(promptIconPath)
    : undefined;
  const targetFallbackIconUrl = promptIconFallbackPath
    ? publicAssetUrl(promptIconFallbackPath)
    : undefined;
  const selectedVisualOptionId = gameState.selection?.kind === 'visual-choice'
    ? gameState.selection.optionId
    : undefined;
  const selectedVisualEntityId = selectedVisualOptionId
    ? question?.visualChoices?.find((choice) => choice.id === selectedVisualOptionId)?.entityId
    : undefined;
  const feedbackClass = feedback && !gameComplete
    ? ` question-cue--${feedback.tone}`
    : '';
  const showActionFeedback = feedback && !gameComplete && gameState.status === 'ready-for-next';
  const validatedAnswer = gameState.status === 'ready-for-next'
    ? gameState.lastAnswer
    : null;
  const correctTextAnswer = validatedAnswer?.answerKind === 'text-input' &&
    !validatedAnswer.isCorrect
    ? firstTextAnswer(question)
    : undefined;

  function handleTextSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canValidate) {
      onValidate();
    }
  }

  return (
    <>
      <section
        className={`question-cue${feedbackClass}${gameComplete ? ' question-cue--complete' : ''}`}
        aria-label="Current question"
      >
        <span className="prompt-label" data-testid="prompt-label">
          {gameComplete ? 'Game over' : question?.promptLabel ?? 'Loading…'}
        </span>
        <span className="game-bar__target">
          {!gameComplete && targetFlagUrl ? (
            <img
              key={targetFlagUrl}
              className="target-icon"
              src={targetFlagUrl}
              alt=""
              aria-hidden="true"
              data-testid="target-icon"
              onError={(event) => {
                if (
                  targetFallbackIconUrl &&
                  event.currentTarget.dataset.fallbackApplied !== 'true'
                ) {
                  event.currentTarget.dataset.fallbackApplied = 'true';
                  event.currentTarget.src = targetFallbackIconUrl;
                } else {
                  event.currentTarget.style.visibility = 'hidden';
                }
              }}
            />
          ) : null}
          <strong id="country-prompt" data-testid="country-prompt">
            {gameComplete ? endMessage(gameState) : targetName ?? 'Loading…'}
          </strong>
        </span>
        {!gameComplete && question?.answerKind === 'text-input' ? (
          <form className="text-answer-form" onSubmit={handleTextSubmit}>
            <label className="sr-only" htmlFor="text-answer">Answer</label>
            <input
              id="text-answer"
              data-testid="text-answer"
              type="text"
              value={textAnswer}
              autoComplete="off"
              spellCheck={false}
              placeholder="Type the capital"
              onChange={(event) => onTextAnswerChange(event.target.value)}
            />
            {validationMessage ? (
              <span className="text-answer-message" role="alert">{validationMessage}</span>
            ) : null}
            {correctTextAnswer ? (
              <span className="text-answer-correction" data-testid="correct-text-answer">
                Correct answer: {correctTextAnswer}
              </span>
            ) : null}
          </form>
        ) : null}
        {!gameComplete && question?.answerKind === 'visual-choice' ? (
          <div className="flag-choice-grid" data-testid="flag-choice-grid">
            {question.visualChoices?.map((option, optionIndex) => (
              <FlagImage
                key={option.entityId}
                option={option}
                optionIndex={optionIndex}
                optionCount={question.visualChoices?.length ?? 0}
                selected={selectedVisualEntityId === option.entityId}
                feedbackKind={visualChoiceFeedbackKind(option, validatedAnswer)}
                onSelect={onVisualChoiceSelect}
              />
            ))}
          </div>
        ) : null}
        {!gameComplete &&
        question?.answerKind === 'map-selection' &&
        !feedback &&
        (interactionState === 'pre-selection' || interactionState === 'selected-but-unvalidated') ? (
          <span className="question-cue__hint" data-testid="action-status">
            {interactionState === 'selected-but-unvalidated'
              ? 'Ready to check'
              : passiveStatus(question)}
          </span>
        ) : null}
      </section>

      <section className="game-bar" aria-label="Current action" data-testid="game-bar">
        <div className="game-bar__answer" aria-live="polite">
          {interactionState === 'next-question' ? (
            <span className="game-bar__hint" data-testid="action-status">Loading…</span>
          ) : interactionState === 'validating' ? (
            <span className="game-bar__hint" data-testid="action-status">Checking…</span>
          ) : showActionFeedback ? (
            <span
              className={`game-bar__feedback game-bar__feedback--${feedback.tone}`}
              data-testid="feedback-panel"
            >
              <strong>{feedback.title}</strong>
              <span className="sr-only" data-testid="accessible-feedback" role="status">
                {feedback.title}. {feedback.detail}
              </span>
            </span>
          ) : feedback?.tone === 'correct' ? (
            <span className="sr-only" data-testid="accessible-feedback" role="status">
              {feedback.title}. {feedback.detail}
            </span>
          ) : feedback ? (
            <span className="sr-only" data-testid="accessible-feedback" role="status">
              {feedback.title}. {feedback.detail}
            </span>
          ) : (
            <span className="game-bar__feedback-spacer" aria-hidden="true" />
          )}
          {gameComplete ? (
            <div className="game-summary" data-testid="game-summary">
              {gameState.config.scored && gameState.config.scoreVisibility !== 'hidden' ? (
                <span><small>Final score</small><strong data-testid="final-score">{gameState.score.toLocaleString('en-US')}</strong></span>
              ) : null}
              <span><small>Answered</small><strong data-testid="final-answered">{answeredCount}</strong></span>
              <span><small>Errors</small><strong data-testid="final-errors">{gameState.errors}</strong></span>
              <span><small>Best streak</small><strong data-testid="final-best-streak">{gameState.bestStreak}</strong></span>
              {gameState.config.timed ? (
                <span><small>Total time</small><strong data-testid="final-time">{formatDuration(elapsedSeconds)}</strong></span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="game-bar__actions">
          {gameComplete ? (
            <>
              <button className="button button--compact" type="button" onClick={onRestart}>
                Play again
              </button>
              <button className="button button--ghost button--compact" type="button" onClick={onConfigure}>
                Settings
              </button>
            </>
          ) : isValidating ? (
            <button
              className="button button--compact"
              type="button"
              disabled
            >
              Checking…
            </button>
          ) : gameState.status === 'ready-for-next' ? (
            <button
              className="button button--compact"
              type="button"
              disabled={!canAdvance}
              onClick={onNext}
            >
              {isAdvancing ? 'Loading…' : willFinish(gameState) ? 'Finish' : 'Next'}
            </button>
          ) : canValidate ? (
            <button
              className="button button--compact"
              type="button"
              disabled={!canValidate}
              onClick={onValidate}
            >
              Check answer
            </button>
          ) : null}
        </div>
      </section>
    </>
  );
}
