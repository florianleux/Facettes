// Game scoring and similarity thresholds
export const SIMILARITY_THRESHOLDS = {
  EXACT_MATCH: 0.7,
  PARTIAL_MATCH_ADJUSTMENT: 0.6,
  CLOSE_MATCH: 0.5,
  LONG_TITLE_LENGTH: 30,
  MINIMUM_GUESS_LENGTH: 5,
};

// Image rendering configuration
export const IMAGE_RENDERING = {
  INITIAL_PERCENT: 0.01,
  MAX_RENDER_PERCENT: 0.8,
  FINAL_PERCENT: 1,
  SMALL_INCREMENT: 0.01,
  LARGE_INCREMENT: 0.1,
  THRESHOLD: 0.1,
  TIMER_DIVISIONS: 11,
};

// Title hint: the one place that sets how fast letters are revealed.
// Share of the round elapsed is from 0 (painting shown) to 1 (time up).
export const TITLE_HINT = {
  HIDDEN_UNTIL: 0.1, // no letter shows before this share of the round
  REVEALED_AT_END: 0.75, // share of the letters shown when time is up
};
