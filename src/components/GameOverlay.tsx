import type { RefObject } from 'react';

import type { GameState } from '../features/game/gameState';
import { getGameModeDefinition } from '../features/game/modeRegistry';
import { getSessionPolicyDefinition } from '../features/game/sessionPolicies';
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
  const sessionBadge = getSessionPolicyDefinition(gameState.config.policyId).label;
  const modeLabel = getGameModeDefinition(gameState.config.modeId).shortLabel;

  return (
    <aside className="session-hud" aria-label="Game session status" data-testid="session-hud">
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
      <span className="session-pill session-pill--badge" data-testid="session-badge">
        {sessionBadge}
        <small>{modeLabel}</small>
      </span>
      <span className="session-pill">
        <small>Question</small>
        <strong data-testid="round-progress">{progress}</strong>
      </span>
      {gameState.config.scored && gameState.config.scoreVisibility === 'live' ? (
        <span className="session-pill">
          <small>Score</small>
          <strong data-testid="score">{gameState.score.toLocaleString('en-US')}</strong>
        </span>
      ) : null}
      {gameState.config.timed ? (
        <span className="session-pill session-pill--timer">
          <small>Time</small>
          <strong data-testid="elapsed-time">{formatDuration(elapsedSeconds)}</strong>
          {remainingSeconds !== null ? (
            <span data-testid="time-remaining">Left {formatDuration(remainingSeconds)}</span>
          ) : null}
        </span>
      ) : null}
    </aside>
  );
}
