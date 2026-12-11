// Plain functions, kept apart from the store so tests run without Vue.
export default {
  SET_DIFFICULTY: (state, value) => {
    state.difficulty = value;
    state.playerScore = 0;
    state.gameHistory = [];
    state.gameStarted = true; // Mark game as started
  },
  // A round ends once, with its result, points and seconds (see roundOutcome
  // in utils/rules.js): later valid answers for it are ignored.
  SCORE_ROUND: (state, { roundIndex, result, points, seconds }) => {
    const round = state.gameHistory[roundIndex];
    if (!round || round.result !== null) return;
    Object.assign(round, { result, points, seconds });
    state.playerScore += points;
  },
  // A copy, so a game never writes its points on the catalog.
  ADD_GAME_HISTORY: (state, painting) => {
    state.gameHistory.push({ ...painting, result: null, points: null, seconds: null });
  },
};
