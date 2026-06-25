import { describe, expect, it } from 'vitest';

import type { CountryRecord } from '../../src/data/types';
import { createFeedbackView } from '../../src/features/feedback/feedback';
import type { AnswerResult } from '../../src/features/game/gameState';

function country(id: string, displayName: string): CountryRecord {
  return {
    id,
    name: displayName,
    displayName,
    aliases: [],
    category: 'country',
    status: 'country',
    includeInMvp: true,
    playablePools: ['countries', 'countries_dependencies', 'all'],
    naturalEarth: { adm0A3: id.toUpperCase(), type: 'Fixture' },
    representativePoint: { lon: 0, lat: 0, method: 'manual' },
    geometryRef: id,
    flagPath: '/assets/icons/entity-country.svg',
    iconPath: '/assets/icons/entity-country.svg',
    flagStatus: 'fallback',
    flagFallbackReason: 'Fixture fallback.',
    flagMappingRationale: 'Fixture flag mapping.',
  };
}

describe('createFeedbackView', () => {
  it('keeps wrong-answer feedback generic and does not disclose the correct answer text', () => {
    const target = country('target', 'Target Country');
    const selected = country('selected', 'Selected Country');
    const answer: AnswerResult = {
      committed: true,
      isCorrect: false,
      answerKind: 'map-selection',
      targetCountryId: target.id,
      clickedCountryId: selected.id,
      clickedPoint: { lon: 12, lat: 34 },
      distanceKm: 456,
    };

    const feedback = createFeedbackView(answer, target, selected);

    expect(feedback).toMatchObject({
      tone: 'wrong',
      title: 'Incorrect',
    });
    expect(feedback.detail).toContain('456 km away');
    expect(feedback.detail).not.toContain('Target Country');
    expect(feedback.detail).not.toContain('Selected Country');
  });
});
