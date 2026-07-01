import type { RefObject } from 'react';

import type { GameState } from '../features/game/gameState';
import { formatDuration } from '../lib/time/formatDuration';

interface GameOverlayProps {
  gameState: GameState;
  elapsedSeconds: number;
  remainingSeconds: number | null;
  exitButtonRef: RefObject<HTMLButtonElement | null>;
  onExit: () => void;
}

export function GameOverlay({
  gameState,
  elapsedSeconds,
  remainingSeconds,
  exitButtonRef,
  onExit,
}: GameOverlayProps) {
  const activeRound = Math.min(gameState.roundIndex + 1, gameState.totalRounds);
  const progress = gameState.totalRounds > 0
    ? `${activeRound} / ${gameState.totalRounds}`
    : 'Unlimited';

  return (
    <aside className="session-hud" aria-label="Game session status" data-testid="session-hud">
      <div className="session-left-stack">
        <span className="game-timer-card" data-testid="session-timer">
          <small>{gameState.config.timed ? 'Time' : 'Timer'}</small>
          <strong data-testid="elapsed-time">{formatDuration(elapsedSeconds)}</strong>
          {remainingSeconds !== null ? (
            <span data-testid="time-remaining">Left {formatDuration(remainingSeconds)}</span>
          ) : null}
        </span>
        <button
          ref={exitButtonRef}
          className="session-exit"
          type="button"
          aria-label="Exit game"
          onClick={onExit}
        >
          <span aria-hidden="true">×</span>
          <span className="session-exit__text">Exit</span>
        </button>
      </div>

      <div className="game-stat-stack" aria-label="Game metrics">
        <span className="game-stat-card">
          <small>Question</small>
          <strong data-testid="round-progress">{progress}</strong>
        </span>
        <span className="game-stat-card">
          <small>Score</small>
          <strong data-testid="score">
            {gameState.config.scored && gameState.config.scoreVisibility === 'live'
              ? gameState.score.toLocaleString('en-US')
              : '—'}
          </strong>
        </span>
        <span className="game-stat-card">
          <small>Streak</small>
          <strong data-testid="streak">{gameState.streak.toLocaleString('en-US')}</strong>
        </span>
        <span className="game-stat-card">
          <small>Errors</small>
          <strong data-testid="errors">{gameState.errors.toLocaleString('en-US')}</strong>
        </span>
      </div>
    </aside>
  );
}
