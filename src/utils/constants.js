// Game scoring and similarity thresholds
export const SIMILARITY_THRESHOLDS = {
  EXACT_MATCH: 0.7,
  PARTIAL_MATCH_ADJUSTMENT: 0.6,
  CLOSE_MATCH: 0.5,
  LONG_TITLE_LENGTH: 30,
  MINIMUM_GUESS_LENGTH: 5,
};

// Pixelation: the size of a "pixel" halves at each step, down to 1 px
// (64, 32, 16, 8, 4, 2, 1). The steps are evenly spread over the round.
// The sizes are for a painting shown REFERENCE_HEIGHT px high, and scale with
// the painting's display height: a phone shows as many "pixels" across.
export const PIXELATION = {
  START_SIZE: 64, // must be a power of 2
  REFERENCE_HEIGHT: 400,
};

// Scoring: the one place that sets the points for a right answer.
// Each second left is worth the same: 100 points with 30 s left.
// The painter alone (title not found) keeps this share of the points of the
// moment it was given.
export const SCORING = {
  POINTS_PER_SECOND: 10 / 3,
  PAINTER_SHARE: 0.5,
};

// Title hint: the one place that sets how fast letters are revealed.
// Share of the round elapsed is from 0 (painting shown) to 1 (time up).
export const TITLE_HINT = {
  HIDDEN_UNTIL: 0.1, // no letter shows before this share of the round
  REVEALED_AT_END: 0.75, // share of the letters shown when time is up
};

// Timer: it beats and turns red only in the last seconds of the round.
export const TIMER = {
  URGENT_SECONDS: 5,
};
