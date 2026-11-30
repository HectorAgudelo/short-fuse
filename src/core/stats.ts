import type { RoundResult } from "./round";

export type MatchStats = {
  roundsPlayed: number;
  playerRoundsWon: number;
  aiRoundsWon: number;
  ties: number;
  playerPerfectDefuses: number;
  aiPerfectDefuses: number;
};

// Creates an empty match stats record at the start of a match.
export function createMatchStats(): MatchStats {
  return {
    roundsPlayed: 0,
    playerRoundsWon: 0,
    aiRoundsWon: 0,
    ties: 0,
    playerPerfectDefuses: 0,
    aiPerfectDefuses: 0,
  };
}

// Returns a new match stats record updated with one finished round's result.
export function recordRoundStats(
  stats: MatchStats,
  result: RoundResult,
): MatchStats {
  const nextStats: MatchStats = {
    ...stats,
    roundsPlayed: stats.roundsPlayed + 1,
  };

  if (result.winner === "tie") {
    return { ...nextStats, ties: stats.ties + 1 };
  }

  if (result.winner === "player") {
    const perfectBonus = result.isPerfectDefuse ? 1 : 0;
    return {
      ...nextStats,
      playerRoundsWon: stats.playerRoundsWon + 1,
      playerPerfectDefuses: stats.playerPerfectDefuses + perfectBonus,
    };
  }

  const perfectBonus = result.isPerfectDefuse ? 1 : 0;
  return {
    ...nextStats,
    aiRoundsWon: stats.aiRoundsWon + 1,
    aiPerfectDefuses: stats.aiPerfectDefuses + perfectBonus,
  };
}
