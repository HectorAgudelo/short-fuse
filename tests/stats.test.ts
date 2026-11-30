import { describe, expect, it } from "vitest";
import { createMatchStats, recordRoundStats } from "../src/core/stats";

describe("createMatchStats", () => {
  it("starts all match stat counters at zero", () => {
    expect(createMatchStats()).toEqual({
      roundsPlayed: 0,
      playerRoundsWon: 0,
      aiRoundsWon: 0,
      ties: 0,
      playerPerfectDefuses: 0,
      aiPerfectDefuses: 0,
    });
  });
});

describe("recordRoundStats", () => {
  it("counts a normal player round win", () => {
    const updated = recordRoundStats(createMatchStats(), {
      winner: "player",
      isPerfectDefuse: false,
    });

    expect(updated).toEqual({
      roundsPlayed: 1,
      playerRoundsWon: 1,
      aiRoundsWon: 0,
      ties: 0,
      playerPerfectDefuses: 0,
      aiPerfectDefuses: 0,
    });
  });

  it("counts a normal Rookie round win", () => {
    const updated = recordRoundStats(createMatchStats(), {
      winner: "ai",
      isPerfectDefuse: false,
    });

    expect(updated).toEqual({
      roundsPlayed: 1,
      playerRoundsWon: 0,
      aiRoundsWon: 1,
      ties: 0,
      playerPerfectDefuses: 0,
      aiPerfectDefuses: 0,
    });
  });

  it("counts a tie round without adding wins or perfect defuses", () => {
    const updated = recordRoundStats(createMatchStats(), {
      winner: "tie",
      isPerfectDefuse: false,
    });

    expect(updated).toEqual({
      roundsPlayed: 1,
      playerRoundsWon: 0,
      aiRoundsWon: 0,
      ties: 1,
      playerPerfectDefuses: 0,
      aiPerfectDefuses: 0,
    });
  });

  it("counts perfect defuses separately for the player and Rookie", () => {
    const afterPlayerPerfect = recordRoundStats(createMatchStats(), {
      winner: "player",
      isPerfectDefuse: true,
    });
    const afterAiPerfect = recordRoundStats(afterPlayerPerfect, {
      winner: "ai",
      isPerfectDefuse: true,
    });

    expect(afterPlayerPerfect.playerRoundsWon).toBe(1);
    expect(afterPlayerPerfect.playerPerfectDefuses).toBe(1);
    expect(afterPlayerPerfect.aiPerfectDefuses).toBe(0);
    expect(afterAiPerfect).toEqual({
      roundsPlayed: 2,
      playerRoundsWon: 1,
      aiRoundsWon: 1,
      ties: 0,
      playerPerfectDefuses: 1,
      aiPerfectDefuses: 1,
    });
  });

  it("does not mutate the existing stats object", () => {
    const initial = createMatchStats();
    const snapshot = structuredClone(initial);

    recordRoundStats(initial, { winner: "player", isPerfectDefuse: true });

    expect(initial).toEqual(snapshot);
  });
});
