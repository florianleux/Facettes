// Plain functions, kept apart from the store so tests run without Vue.
export default {
  SET_DIFFICULTY: (state, value) => {
    state.difficulty = value;
    state.playerScore = 0;
    state.gameHistory = [];
    state.gameStarted = true; // Mark game as started
  },
  // A round is scored once: later valid answers for it are ignored.
  SCORE_ROUND: (state, { roundIndex, points }) => {
    const round = state.gameHistory[roundIndex];
    if (!round || round.points !== null) return;
    round.points = points;
    state.playerScore += points;
  },
  // A copy, so a game never writes its points on the catalog.
  ADD_GAME_HISTORY: (state, painting) => {
    state.gameHistory.push({ ...painting, points: null });
  },
};
