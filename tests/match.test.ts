import { describe, expect, it } from "vitest";
import {
  AI_CHARGE_DELAY_SECONDS,
  AI_REVEAL_DELAY_SECONDS,
} from "../src/core/config";
import { advanceAiTurn, createAiTurnState } from "../src/core/ai";
import {
  advanceRoundFlow,
  applyRoundResult,
  continueAfterResult,
  createRoundFlowState,
  startMatch,
} from "../src/core/match";
import { createRng } from "../src/core/rng";
import {
  compareRoundTotals,
  lockInPlayer,
  startRound,
  takePlayerCharge,
} from "../src/core/round";

describe("startMatch", () => {
  it("starts both fuses at 3 and the match not over", () => {
    const state = startMatch();

    expect(state.playerFuse).toBe(3);
    expect(state.aiFuse).toBe(3);
    expect(state.isMatchOver).toBe(false);
    expect(state.matchWinner).toBeNull();
  });
});

describe("applyRoundResult", () => {
  it("burns 1 segment of the player fuse when the player loses normally", () => {
    const state = applyRoundResult(startMatch(), {
      winner: "ai",
      isPerfectDefuse: false,
    });

    expect(state.playerFuse).toBe(2);
    expect(state.aiFuse).toBe(3);
  });

  it("burns 1 segment of the AI fuse when the AI loses normally", () => {
    const state = applyRoundResult(startMatch(), {
      winner: "player",
      isPerfectDefuse: false,
    });

    expect(state.aiFuse).toBe(2);
    expect(state.playerFuse).toBe(3);
  });

  it("burns 2 segments when the loser faces a perfect defuse", () => {
    const state = applyRoundResult(startMatch(), {
      winner: "player",
      isPerfectDefuse: true,
    });

    expect(state.aiFuse).toBe(1);
  });

  it("burns nothing on a tie", () => {
    const state = applyRoundResult(startMatch(), {
      winner: "tie",
      isPerfectDefuse: false,
    });

    expect(state).toEqual(startMatch());
  });

  it("ends the match with the AI as winner when the player fuse reaches 0", () => {
    const state = applyRoundResult(
      { ...startMatch(), playerFuse: 1 },
      { winner: "ai", isPerfectDefuse: false },
    );

    expect(state.playerFuse).toBe(0);
    expect(state.isMatchOver).toBe(true);
    expect(state.matchWinner).toBe("ai");
  });

  it("ends the match with the player as winner when the AI fuse reaches 0", () => {
    const state = applyRoundResult(
      { ...startMatch(), aiFuse: 2 },
      { winner: "player", isPerfectDefuse: true },
    );

    expect(state.aiFuse).toBe(0);
    expect(state.isMatchOver).toBe(true);
    expect(state.matchWinner).toBe("player");
  });

  it("never lets a fuse go below 0", () => {
    const state = applyRoundResult(
      { ...startMatch(), playerFuse: 1 },
      { winner: "ai", isPerfectDefuse: true },
    );

    expect(state.playerFuse).toBe(0);
  });

  it("ignores round results after the match is over", () => {
    const overState = applyRoundResult(
      { ...startMatch(), playerFuse: 1 },
      { winner: "ai", isPerfectDefuse: false },
    );
    const afterState = applyRoundResult(overState, {
      winner: "player",
      isPerfectDefuse: false,
    });

    expect(afterState).toEqual(overState);
  });
});

describe("advanceRoundFlow", () => {
  it("keeps playing while the player has not overloaded and the AI turn is incomplete", () => {
    const match = startMatch();
    const round = startRound(createRng(12345));
    const flow = createRoundFlowState();

    const step = advanceRoundFlow(match, round, flow, false);

    expect(step.outcome).toBe("playing");
    expect(step.match).toEqual(match);
    expect(step.flow.isShowingResult).toBe(false);
  });

  it("resolves immediately on player overload by burning one segment and showing the summary", () => {
    const match = startMatch();
    const round = {
      ...startRound(createRng(12345)),
      code: 23,
      playerTotal: 26,
      aiTotal: 15,
      isPlayerOverloaded: true,
    };

    const step = advanceRoundFlow(match, round, createRoundFlowState(), false);

    expect(step.outcome).toBe("round-resolved");
    expect(step.match.playerFuse).toBe(2);
    expect(step.match.aiFuse).toBe(3);
    expect(step.flow.isShowingResult).toBe(true);
    expect(step.flow.resultText).toContain("Rookie wins");
    expect(step.flow.totalsText).toBe("You 26 · Rookie 15 · Code 23");
    expect(step.flow.fuseText).toBe("You lose 1 fuse segment");
  });

  it("resolves when the AI turn finishes and burns two AI segments on a perfect defuse", () => {
    const match = startMatch();
    const round = {
      ...lockInPlayer(startRound(createRng(12345))),
      code: 25,
      playerTotal: 25,
      aiTotal: 22,
    };

    const step = advanceRoundFlow(match, round, createRoundFlowState(), true);

    expect(step.outcome).toBe("round-resolved");
    expect(step.match.aiFuse).toBe(1);
    expect(step.match.playerFuse).toBe(3);
    expect(step.flow.resultText).toContain("Perfect defuse");
    expect(step.flow.totalsText).toBe("You 25 · Rookie 22 · Code 25");
    expect(step.flow.fuseText).toBe("Perfect defuse! Rookie loses 2");
  });

  it("resolves a normal player win and reports Rookie losing 1 fuse segment", () => {
    const match = startMatch();
    const round = {
      ...lockInPlayer(startRound(createRng(12345))),
      code: 26,
      playerTotal: 24,
      aiTotal: 27,
    };

    const step = advanceRoundFlow(match, round, createRoundFlowState(), true);

    expect(step.outcome).toBe("round-resolved");
    expect(step.match.aiFuse).toBe(2);
    expect(step.flow.totalsText).toBe("You 24 · Rookie 27 · Code 26");
    expect(step.flow.fuseText).toBe("Rookie loses 1 fuse segment");
  });

  it("shows a tie summary without burning fuses", () => {
    const match = startMatch();
    const round = {
      ...lockInPlayer(startRound(createRng(12345))),
      code: 25,
      playerTotal: 21,
      aiTotal: 21,
    };

    const step = advanceRoundFlow(match, round, createRoundFlowState(), true);

    expect(step.outcome).toBe("round-resolved");
    expect(step.match).toEqual(match);
    expect(step.flow.resultText).toContain("Tie");
    expect(step.flow.totalsText).toBe("You 21 · Rookie 21 · Code 25");
    expect(step.flow.fuseText).toBe("Tie: no fuse burned");
  });

  it("stays in showing-result with no automatic countdown after resolving", () => {
    const match = startMatch();
    const round = {
      ...startRound(createRng(12345)),
      code: 23,
      playerTotal: 26,
      isPlayerOverloaded: true,
    };
    const resolved = advanceRoundFlow(
      match,
      round,
      createRoundFlowState(),
      false,
    );

    const nextTick = advanceRoundFlow(
      resolved.match,
      resolved.round,
      resolved.flow,
      false,
    );

    expect(nextTick.outcome).toBe("showing-result");
    expect(nextTick.match).toEqual(resolved.match);
    expect(nextTick.round).toEqual(resolved.round);
    expect(nextTick.flow).toEqual(resolved.flow);
  });

  it("does not mutate the match, round, or flow state", () => {
    const match = startMatch();
    const round = {
      ...startRound(createRng(12345)),
      isPlayerOverloaded: true,
    };
    const flow = createRoundFlowState();
    const originalMatch = structuredClone(match);
    const originalRound = structuredClone(round);
    const originalFlow = structuredClone(flow);

    advanceRoundFlow(match, round, flow, false);

    expect(match).toEqual(originalMatch);
    expect(round).toEqual(originalRound);
    expect(flow).toEqual(originalFlow);
  });

  it("does not allow taking another charge after the player overloads", () => {
    const overloadedRound = {
      ...startRound(createRng(12345)),
      code: 23,
      playerTotal: 26,
      isPlayerOverloaded: true,
    };

    expect(takePlayerCharge(overloadedRound)).toEqual(overloadedRound);
  });

  it("counts a player exact hit as a perfect defuse even when the AI overloads", () => {
    const round = {
      ...lockInPlayer(startRound(createRng(12345))),
      code: 25,
      playerTotal: 25,
      aiTotal: 29,
    };

    expect(compareRoundTotals(round)).toEqual({
      winner: "player",
      isPerfectDefuse: true,
    });
  });

  it("replays the exact same full match from start to finish for the same seed", () => {
    const firstReplay = simulateFullMatch(4242);
    const secondReplay = simulateFullMatch(4242);
    const differentReplay = simulateFullMatch(9876);

    expect(firstReplay).toEqual(secondReplay);
    expect(firstReplay.rounds.length).toBeGreaterThanOrEqual(2);
    expect(firstReplay).not.toEqual(differentReplay);
  });

  it("can end in both a player match win and a Rookie match win across seeds", () => {
    const winners = new Set<string>();
    for (let seed = 1; seed <= 25; seed += 1) {
      const summary = simulateFullMatch(seed * 7919);
      if (summary.winner !== null) {
        winners.add(summary.winner);
      }
    }

    expect(winners.has("player")).toBe(true);
    expect(winners.has("ai")).toBe(true);
  });
});

describe("continueAfterResult", () => {
  it("starts the next round from the current RNG when fuses remain", () => {
    const match = startMatch();
    const round = {
      ...startRound(createRng(12345)),
      code: 23,
      playerTotal: 26,
      isPlayerOverloaded: true,
    };
    const resolved = advanceRoundFlow(
      match,
      round,
      createRoundFlowState(),
      false,
    );

    const nextStep = continueAfterResult(
      resolved.match,
      resolved.round,
      resolved.flow,
    );

    expect(nextStep.outcome).toBe("next-round");
    expect(nextStep.round).toEqual(startRound(round.rng));
    expect(nextStep.flow.isShowingResult).toBe(false);
    expect(nextStep.flow.resultText).toBe("");
  });

  it("signals match over when a fuse reaches 0", () => {
    const match = { ...startMatch(), playerFuse: 1 };
    const round = {
      ...startRound(createRng(12345)),
      code: 26,
      playerTotal: 24,
      aiTotal: 26,
    };
    const resolved = advanceRoundFlow(
      match,
      round,
      createRoundFlowState(),
      true,
    );
    expect(resolved.match.playerFuse).toBe(0);
    expect(resolved.match.isMatchOver).toBe(true);
    expect(resolved.flow.fuseText).toBe("Perfect defuse! You lose 2");

    const finished = continueAfterResult(
      resolved.match,
      resolved.round,
      resolved.flow,
    );

    expect(finished.outcome).toBe("match-over");
    expect(finished.match.matchWinner).toBe("ai");
  });

  it("stays playing if called before a round result is showing", () => {
    const match = startMatch();
    const round = startRound(createRng(12345));
    const flow = createRoundFlowState();

    const step = continueAfterResult(match, round, flow);

    expect(step.outcome).toBe("playing");
    expect(step.round).toEqual(round);
  });

  it("does not mutate the match, round, or flow state", () => {
    const resolved = advanceRoundFlow(
      startMatch(),
      { ...startRound(createRng(12345)), isPlayerOverloaded: true },
      createRoundFlowState(),
      false,
    );
    const originalMatch = structuredClone(resolved.match);
    const originalRound = structuredClone(resolved.round);
    const originalFlow = structuredClone(resolved.flow);

    continueAfterResult(resolved.match, resolved.round, resolved.flow);

    expect(resolved.match).toEqual(originalMatch);
    expect(resolved.round).toEqual(originalRound);
    expect(resolved.flow).toEqual(originalFlow);
  });
});

function simulateFullMatch(seed: number): {
  winner: "player" | "ai" | null;
  rounds: Array<{
    code: number;
    playerCharges: number[];
    aiCharges: number[];
    taunts: string[];
    playerFuseAfter: number;
    aiFuseAfter: number;
  }>;
} {
  let match = startMatch();
  let round = startRound(createRng(seed));
  const rounds: Array<{
    code: number;
    playerCharges: number[];
    aiCharges: number[];
    taunts: string[];
    playerFuseAfter: number;
    aiFuseAfter: number;
  }> = [];

  while (!match.isMatchOver) {
    while (!round.isPlayerOverloaded && round.code - round.playerTotal > 4) {
      round = takePlayerCharge(round);
    }

    const taunts: string[] = [];
    let aiTurn = createAiTurnState();
    if (!round.isPlayerOverloaded) {
      round = lockInPlayer(round);
      const revealStep = advanceAiTurn(aiTurn, round, AI_REVEAL_DELAY_SECONDS);
      round = revealStep.round;
      aiTurn = revealStep.aiTurn;

      while (!aiTurn.isTurnComplete) {
        const chargeStep = advanceAiTurn(
          aiTurn,
          round,
          AI_CHARGE_DELAY_SECONDS,
        );
        round = chargeStep.round;
        aiTurn = chargeStep.aiTurn;
        taunts.push(aiTurn.currentTaunt);
      }
    }

    const resolved = advanceRoundFlow(
      match,
      round,
      createRoundFlowState(),
      aiTurn.isTurnComplete,
    );
    match = resolved.match;
    rounds.push({
      code: round.code,
      playerCharges: round.playerCharges,
      aiCharges: round.aiCharges,
      taunts,
      playerFuseAfter: match.playerFuse,
      aiFuseAfter: match.aiFuse,
    });

    const continued = continueAfterResult(match, resolved.round, resolved.flow);
    match = continued.match;
    round = continued.round;
  }

  return {
    winner: match.matchWinner,
    rounds,
  };
}
