import { useState, type FormEvent } from 'react';

import { PLAYABLE_POOL_OPTIONS } from '../data/playablePools';
import type { CountryRecord, PlayablePoolId } from '../data/types';
import { enabledGameModeDefinitions, type GameModeId } from '../features/game/modeRegistry';
import { questionAvailabilityForDraft } from '../features/game/questions';
import {
  DEFAULT_SETUP_DRAFT,
  SESSION_POLICY_DEFINITIONS,
  resolveSetupDraft,
  type EffectiveSessionConfig,
  type SessionPolicyId,
  type SetupDraft,
  type TextValidationPolicy,
} from '../features/game/sessionPolicies';

interface GameSetupProps {
  playableCount: number;
  records: readonly CountryRecord[];
  poolCounts: Record<PlayablePoolId, number>;
  initialDraft?: Partial<SetupDraft> | null;
  onStart: (config: EffectiveSessionConfig, draft: SetupDraft) => void;
}

const SERIES_SIZES = [10, 20, 30, 50, 100] as const;
const MINUTE_OPTIONS = [0, 1, 2, 3, 5, 10] as const;
const SECOND_OPTIONS = [0, 5, 15, 30, 45] as const;

export function GameSetup({ playableCount, records, poolCounts, initialDraft, onStart }: GameSetupProps) {
  const initialSetupDraft = { ...DEFAULT_SETUP_DRAFT, ...initialDraft };
  const [modeId, setModeId] = useState<GameModeId>(initialSetupDraft.modeId);
  const [policyId, setPolicyId] = useState<SessionPolicyId>(initialSetupDraft.policyId);
  const [poolId, setPoolId] = useState<PlayablePoolId>(initialSetupDraft.poolId);
  const [fixedQuestionCount, setFixedQuestionCount] = useState<number | null>(
    initialSetupDraft.fixedQuestionCount,
  );
  const [minutes, setMinutes] = useState(Math.floor(initialSetupDraft.timeLimitSeconds / 60));
  const [seconds, setSeconds] = useState(initialSetupDraft.timeLimitSeconds % 60);
  const [autoSubmit, setAutoSubmit] = useState(initialSetupDraft.autoSubmit);
  const [autoAdvance, setAutoAdvance] = useState(initialSetupDraft.autoAdvance);
  const [includeAntarctica, setIncludeAntarctica] = useState(initialSetupDraft.includeAntarctica);
  const [showRepresentativePoints, setShowRepresentativePoints] = useState(
    initialSetupDraft.showRepresentativePoints,
  );
  const [textValidationPolicy, setTextValidationPolicy] = useState<TextValidationPolicy>(
    initialSetupDraft.textValidationPolicy,
  );
  const [setupError, setSetupError] = useState<string | null>(null);

  const timeLimitSeconds = minutes * 60 + seconds;
  const selectedPool = PLAYABLE_POOL_OPTIONS.find((pool) => pool.id === poolId);
  const selectedMode = enabledGameModeDefinitions().find((mode) => mode.id === modeId);
  const selectedPolicy = SESSION_POLICY_DEFINITIONS.find((policy) => policy.id === policyId);
  const usesFixedQuestionCount = selectedPolicy?.usesFixedQuestionCount ?? false;
  const usesTimer = selectedPolicy?.timed ?? false;
  const showTextPolicy = selectedMode?.answerEngine === 'text-input';
  const showAutoSubmit = selectedMode?.answerEngine === 'map-selection';
  const questionAvailability = questionAvailabilityForDraft(records, {
    modeId,
    poolId,
    includeAntarctica,
  });
  const selectedEligibleCount = questionAvailability.eligibleCount;

  function draft(): SetupDraft {
    return {
      modeId,
      policyId,
      poolId,
      fixedQuestionCount: usesFixedQuestionCount ? fixedQuestionCount : null,
      timeLimitSeconds,
      autoSubmit: showAutoSubmit ? autoSubmit : false,
      autoAdvance,
      includeAntarctica,
      showRepresentativePoints,
      textValidationPolicy,
      scoreVisibility: 'live',
    };
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSetupError(null);

    const nextDraft = draft();
    try {
      onStart(resolveSetupDraft(nextDraft, questionAvailability), nextDraft);
    } catch (error) {
      setSetupError(error instanceof Error ? error.message : 'The selected setup is not valid.');
    }
  }

  return (
    <main className="setup-shell">
      <section className="setup-card" aria-labelledby="setup-title" data-testid="game-setup">
        <div className="setup-intro">
          <p className="eyebrow">Geography App</p>
          <h1 id="setup-title">Choose your world challenge.</h1>
          <p>
            The local Natural Earth set supports {playableCount} sovereign
            countries by default. Broader local pools add dependencies,
            territories, disputed entities, and Antarctica when selected.
          </p>
        </div>

        <form className="setup-form" onSubmit={handleSubmit}>
          <label className="field">
            <span>Question mode</span>
            <select
              value={modeId}
              data-testid="question-mode"
              onChange={(event) => {
                const nextModeId = event.target.value as GameModeId;
                setModeId(nextModeId);
                const nextCount = questionAvailabilityForDraft(records, {
                  modeId: nextModeId,
                  poolId,
                  includeAntarctica,
                }).eligibleCount;
                setFixedQuestionCount((currentLimit) => (
                  currentLimit !== null && currentLimit > nextCount ? null : currentLimit
                ));
              }}
            >
              {enabledGameModeDefinitions().map((mode) => (
                <option key={mode.id} value={mode.id}>
                  {mode.label}
                </option>
              ))}
            </select>
            <small>
              Modes 1, 4, and 10 are enabled. The other nine canonical modes
              are defined but gated until their capability tests are complete.
            </small>
          </label>

          <label className="field">
            <span>Playable pool</span>
            <select
              value={poolId}
              data-testid="playable-pool"
              onChange={(event) => {
                const nextPoolId = event.target.value as PlayablePoolId;
                setPoolId(nextPoolId);
                const nextCount = questionAvailabilityForDraft(records, {
                  modeId,
                  poolId: nextPoolId,
                  includeAntarctica,
                }).eligibleCount;
                setFixedQuestionCount((currentLimit) => (
                  currentLimit !== null && currentLimit > nextCount ? null : currentLimit
                ));
              }}
            >
              {PLAYABLE_POOL_OPTIONS.map((pool) => (
                <option key={pool.id} value={pool.id}>
                  {pool.label} ({poolCounts[pool.id]})
                </option>
              ))}
            </select>
            <small>{selectedPool?.description}</small>
            <small data-testid="eligible-question-count">
              {selectedEligibleCount} eligible questions for {selectedMode?.shortLabel ?? 'this mode'}
              {questionAvailability.excludedCount > 0
                ? ` (${questionAvailability.excludedCount} excluded by mode capability)`
                : ''}
              .
            </small>
          </label>

          <label className="field">
            <span>Session policy</span>
            <select
              value={policyId}
              data-testid="game-mode"
              onChange={(event) => setPolicyId(event.target.value as SessionPolicyId)}
            >
              {SESSION_POLICY_DEFINITIONS.map((policy) => (
                <option key={policy.id} value={policy.id}>
                  {policy.label}
                </option>
              ))}
            </select>
          </label>

          {usesFixedQuestionCount ? (
            <label className="field">
              <span>Series size</span>
              <select
                value={fixedQuestionCount ?? 'all'}
                data-testid="series-size"
                onChange={(event) => {
                  setFixedQuestionCount(
                    event.target.value === 'all' ? null : Number(event.target.value),
                  );
                }}
              >
                {SERIES_SIZES.filter((size) => size <= selectedEligibleCount).map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
                <option value="all">All eligible ({selectedEligibleCount})</option>
              </select>
            </label>
          ) : null}

          {usesTimer ? (
            <div className="field-group">
              <span>Time limit</span>
              <div className="inline-fields">
                <label>
                  <span className="sr-only">Minutes</span>
                  <select
                    aria-label="Minutes"
                    value={minutes}
                    onChange={(event) => setMinutes(Number(event.target.value))}
                  >
                    {MINUTE_OPTIONS.map((value) => (
                      <option key={value} value={value}>{value} min</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="sr-only">Seconds</span>
                  <select
                    aria-label="Seconds"
                    value={seconds}
                    onChange={(event) => setSeconds(Number(event.target.value))}
                  >
                    {SECOND_OPTIONS.map((value) => (
                      <option key={value} value={value}>{value} sec</option>
                    ))}
                  </select>
                </label>
              </div>
              {timeLimitSeconds < 1 ? <small role="alert">Choose at least five seconds.</small> : null}
            </div>
          ) : null}

          {policyId === 'suddenDeath' ? (
            <div className="mode-note">
              <strong>One committed mistake ends the run.</strong>
              <span>No fixed series size or timer.</span>
            </div>
          ) : null}

          {poolId === 'all' ? (
            <label className="compact-toggle">
              <input
                type="checkbox"
                checked={includeAntarctica}
                onChange={(event) => {
                  const nextIncludeAntarctica = event.target.checked;
                  setIncludeAntarctica(nextIncludeAntarctica);
                  const nextCount = questionAvailabilityForDraft(records, {
                    modeId,
                    poolId,
                    includeAntarctica: nextIncludeAntarctica,
                  }).eligibleCount;
                  setFixedQuestionCount((currentLimit) => (
                    currentLimit !== null && currentLimit > nextCount ? null : currentLimit
                  ));
                }}
              />
              Include Antarctica where the selected mode supports it
            </label>
          ) : null}

          {showTextPolicy ? (
            <label className="field">
              <span>Text matching</span>
              <select
                value={textValidationPolicy}
                data-testid="text-validation-policy"
                onChange={(event) => setTextValidationPolicy(event.target.value as TextValidationPolicy)}
              >
                <option value="tolerant">Tolerant</option>
                <option value="strict">Strict</option>
              </select>
            </label>
          ) : null}

          <fieldset className="automation-options">
            <legend>Map helpers and automation</legend>
            <label>
              <input
                type="checkbox"
                checked={showRepresentativePoints}
                onChange={(event) => setShowRepresentativePoints(event.target.checked)}
              />
              Show centroid markers
            </label>
            {showAutoSubmit ? (
              <label>
                <input
                  type="checkbox"
                  checked={autoSubmit}
                  onChange={(event) => setAutoSubmit(event.target.checked)}
                />
                Submit immediately after a map click
              </label>
            ) : null}
            <label>
              <input
                type="checkbox"
                checked={autoAdvance}
                onChange={(event) => setAutoAdvance(event.target.checked)}
              />
              Advance automatically after feedback
            </label>
          </fieldset>

          {setupError ? <p className="mode-note" role="alert">{setupError}</p> : null}

          <button className="button button--large" type="submit" disabled={usesTimer && timeLimitSeconds < 1}>
            Start game
          </button>
        </form>
      </section>
    </main>
  );
}
