import type { CountryRecord } from '../../data/types';
import { formatDistanceKm } from '../../lib/geo/countryGeometry';
import type { AnswerResult } from '../game/answer';

export interface FeedbackView {
  tone: 'correct' | 'wrong';
  title: string;
  detail: string;
}

export function createFeedbackView(
  answer: AnswerResult,
  target: CountryRecord,
  clickedCountry?: CountryRecord,
): FeedbackView {
  void target;
  void clickedCountry;

  if (answer.isCorrect) {
    return {
      tone: 'correct',
      title: 'Correct',
      detail: 'Selection confirmed.',
    };
  }

  const distance = answer.distanceKm === undefined
    ? 'Distance unavailable'
    : `${formatDistanceKm(answer.distanceKm)} away`;
  return {
    tone: 'wrong',
    title: 'Incorrect',
    detail: `${distance} from the target.`,
  };
}
