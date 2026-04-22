// FSRS-4.5 Free Spaced Repetition Scheduler
// Simplified implementation for flashcard scheduling

export interface FSRSState {
  difficulty: number; // 0-1, how hard the card is
  stability: number; // days, how well you remember it
  retrievability: number; // 0-1, probability you'll remember it
}

export interface FSRSData {
  difficulty: number;
  stability: number;
  retrievability: number;
}

const DEFAULT_DIFFICULTY = 0.5;
const DEFAULT_STABILITY = 1;
const DEFAULT_RETRIEVABILITY = 0.9;

const WEIGHTS = {
  difficulty: [0.4, -0.2, -0.2, 0.0],
  stability: [0.9, 0.1, 0.0, -0.1],
};

export function initializeCard(): FSRSState {
  return {
    difficulty: DEFAULT_DIFFICULTY,
    stability: DEFAULT_STABILITY,
    retrievability: DEFAULT_RETRIEVABILITY,
  };
}

export function calculateNextReview(
  state: FSRSState,
  rating: number, // 1-5, where 1 = again, 5 = easy
  elapsedDays: number
): {
  nextState: FSRSState;
  nextReviewDays: number;
} {
  // Clamp rating to valid range
  const r = Math.max(1, Math.min(5, rating));

  // Calculate new difficulty based on rating
  const newDifficulty = calculateDifficulty(state.difficulty, r);

  // Calculate new stability based on rating and current stats
  const newStability = calculateStability(state, r, elapsedDays);

  // Calculate new retrievability based on elapsed time and stability
  const newRetrievability = Math.pow(
    1 + (1 / state.stability) * 9,
    -Math.min(elapsedDays, state.stability * 10)
  );

  // Calculate days until next review
  // Format: after hard review (1) → 1 day, (2) → 3 days, (3) → 5 days, (4) → 7 days, (5) → 10 days
  const interval = calculateInterval(newStability, newRetrievability, r);

  return {
    nextState: {
      difficulty: Math.max(0, Math.min(1, newDifficulty)),
      stability: Math.max(0.1, newStability),
      retrievability: newRetrievability,
    },
    nextReviewDays: Math.ceil(interval),
  };
}

function calculateDifficulty(oldDifficulty: number, rating: number): number {
  const weights = WEIGHTS.difficulty;
  const index = Math.max(0, Math.min(3, rating - 1));
  const change = weights[index];
  return oldDifficulty + change * (1 - oldDifficulty);
}

function calculateStability(
  state: FSRSState,
  rating: number,
  elapsedDays: number
): number {
  const weights = WEIGHTS.stability;
  const index = Math.max(0, Math.min(3, rating - 1));
  const change = weights[index];

  // If card was easy (rating 5), increase stability more
  if (rating === 5) {
    return state.stability + change * state.stability * 10;
  }
  // If card was hard (rating 1), reset stability
  if (rating === 1) {
    return 1;
  }

  return state.stability + change * state.stability * (1 + elapsedDays / 10);
}

function calculateInterval(
  stability: number,
  retrievability: number,
  rating: number
): number {
  // Base intervals for each rating
  const baseIntervals = [1, 3, 5, 7, 10];
  const baseInterval = baseIntervals[Math.max(0, Math.min(4, rating - 1))];

  // Adjust interval based on stability (higher stability = longer intervals)
  return baseInterval * stability * (1 + Math.random() * 0.1);
}

export function getCardColor(
  difficulty: number,
  nextReviewAt: Date | string | null
): string {
  if (!nextReviewAt) return 'bg-blue-50 border-blue-200';

  const now = new Date();
  const reviewDate = new Date(nextReviewAt);

  if (reviewDate <= now) {
    return 'bg-red-50 border-red-200'; // Due for review
  }

  const daysUntilReview =
    (reviewDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);

  if (daysUntilReview <= 1) {
    return 'bg-yellow-50 border-yellow-200'; // Due soon
  }

  if (difficulty > 0.7) {
    return 'bg-orange-50 border-orange-200'; // Hard card
  }

  return 'bg-green-50 border-green-200'; // Easy card
}

export function getDifficultyLabel(difficulty: number): string {
  if (difficulty < 0.3) return 'Easy';
  if (difficulty < 0.6) return 'Medium';
  return 'Hard';
}

export function getReviewStatus(nextReviewAt: Date | string | null): string {
  if (!nextReviewAt) return 'New card';

  const now = new Date();
  const reviewDate = new Date(nextReviewAt);

  if (reviewDate <= now) {
    return 'Due for review';
  }

  const daysUntilReview = Math.ceil(
    (reviewDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (daysUntilReview === 1) {
    return 'Due tomorrow';
  }

  return `Due in ${daysUntilReview} days`;
}
