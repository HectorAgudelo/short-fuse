import {
  FUSE_SIZE,
  NORMAL_LOSS_SEGMENTS,
  PERFECT_DEFUSE_LOSS_SEGMENTS,
} from "./config";
import {
  compareRoundTotals,
  startRound,
  type RoundResult,
  type RoundState,
} from "./round";

export type MatchState = {
  playerFuse: number;
  aiFuse: number;
  isMatchOver: boolean;
  matchWinner: "player" | "ai" | null;
};

export type RoundFlowOutcome =
  "playing" | "round-resolved" | "showing-result" | "next-round" | "match-over";

export type RoundFlowState = {
  isShowingResult: boolean;
  resultText: string;
  totalsText: string;
  fuseText: string;
  roundWinner: "player" | "ai" | "tie" | null;
};

export type RoundFlowStep = {
  match: MatchState;
  round: RoundState;
  flow: RoundFlowState;
  outcome: RoundFlowOutcome;
};

// Creates a new match where both fuses are full.
export function startMatch(): MatchState {
  return {
    playerFuse: FUSE_SIZE,
    aiFuse: FUSE_SIZE,
    isMatchOver: false,
    matchWinner: null,
  };
}

// Creates the initial round flow state while a round is in progress.
export function createRoundFlowState(): RoundFlowState {
  return {
    isShowingResult: false,
    resultText: "",
    totalsText: "",
    fuseText: "",
    roundWinner: null,
  };
}

// Burns fuse segments for the round loser and ends the match at 0 segments.
export function applyRoundResult(
  state: MatchState,
  result: RoundResult,
): MatchState {
  if (state.isMatchOver || result.winner === "tie") {
    return state;
  }

  let segmentsLost = NORMAL_LOSS_SEGMENTS;
  if (result.isPerfectDefuse) {
    segmentsLost = PERFECT_DEFUSE_LOSS_SEGMENTS;
  }

  let playerFuse = state.playerFuse;
  let aiFuse = state.aiFuse;
  if (result.winner === "player") {
    aiFuse = Math.max(0, aiFuse - segmentsLost);
  } else {
    playerFuse = Math.max(0, playerFuse - segmentsLost);
  }

  let matchWinner: "player" | "ai" | null = null;
  if (aiFuse === 0) {
    matchWinner = "player";
  } else if (playerFuse === 0) {
    matchWinner = "ai";
  }

  return {
    playerFuse,
    aiFuse,
    isMatchOver: matchWinner !== null,
    matchWinner,
  };
}

// Resolves finished rounds into the summary state and holds until continued.
export function advanceRoundFlow(
  match: MatchState,
  round: RoundState,
  flow: RoundFlowState,
  isAiTurnComplete: boolean,
): RoundFlowStep {
  if (flow.isShowingResult) {
    return { match, round, flow, outcome: "showing-result" };
  }

  if (!round.isPlayerOverloaded && !isAiTurnComplete) {
    return { match, round, flow, outcome: "playing" };
  }

  return resolveCompletedRound(match, round);
}

// Advances from the round summary to the next round or the match-over outcome.
export function continueAfterResult(
  match: MatchState,
  round: RoundState,
  flow: RoundFlowState,
): RoundFlowStep {
  if (!flow.isShowingResult) {
    return { match, round, flow, outcome: "playing" };
  }

  if (match.isMatchOver) {
    return { match, round, flow, outcome: "match-over" };
  }

  return {
    match,
    round: startRound(round.rng),
    flow: createRoundFlowState(),
    outcome: "next-round",
  };
}

function resolveCompletedRound(
  match: MatchState,
  round: RoundState,
): RoundFlowStep {
  const result = compareRoundTotals(round);
  const updatedMatch = applyRoundResult(match, result);

  return {
    match: updatedMatch,
    round,
    flow: {
      isShowingResult: true,
      resultText: formatRoundResultText(round, result),
      totalsText: `You ${round.playerTotal} · Rookie ${round.aiTotal} · Code ${round.code}`,
      fuseText: formatFuseSummaryText(result),
      roundWinner: result.winner,
    },
    outcome: "round-resolved",
  };
}

function formatFuseSummaryText(result: RoundResult): string {
  if (result.winner === "tie") {
    return "Tie: no fuse burned";
  }

  if (result.isPerfectDefuse) {
    if (result.winner === "player") {
      return `Perfect defuse! Rookie loses ${PERFECT_DEFUSE_LOSS_SEGMENTS}`;
    }
    return `Perfect defuse! You lose ${PERFECT_DEFUSE_LOSS_SEGMENTS}`;
  }

  if (result.winner === "player") {
    return `Rookie loses ${NORMAL_LOSS_SEGMENTS} fuse segment`;
  }
  return `You lose ${NORMAL_LOSS_SEGMENTS} fuse segment`;
}

function formatRoundResultText(round: RoundState, result: RoundResult): string {
  if (result.winner === "tie") {
    return "Tie round — no fuse burned";
  }

  if (result.winner === "player") {
    if (result.isPerfectDefuse) {
      return "Perfect defuse! You win the round";
    }
    if (round.aiTotal > round.code) {
      return "Rookie overloaded! You win the round";
    }
    return "You win the round!";
  }

  if (round.isPlayerOverloaded) {
    return "Overload! Rookie wins the round";
  }
  if (result.isPerfectDefuse) {
    return "Perfect defuse! Rookie wins the round";
  }
  return "Rookie wins the round!";
}
