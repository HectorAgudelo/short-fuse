import { CHARGE_MAX, CHARGE_MIN, CODE_MAX, CODE_MIN } from "./config";
import { randomInt, type Rng } from "./rng";

export type RoundState = {
  code: number;
  playerCharges: number[];
  aiCharges: number[];
  aiHiddenChargeIndex: number;
  playerTotal: number;
  isPlayerOverloaded: boolean;
  aiTotal: number;
  turn: "player" | "ai";
  rng: Rng;
};

export type RoundResult = {
  winner: "player" | "ai" | "tie";
  isPerfectDefuse: boolean;
};

// Compares round totals after accounting for overloads and perfect defuses.
export function compareRoundTotals(state: RoundState): RoundResult {
  if (state.isPlayerOverloaded) {
    return { winner: "ai", isPerfectDefuse: false };
  }

  if (state.aiTotal > state.code) {
    return {
      winner: "player",
      isPerfectDefuse: state.playerTotal === state.code,
    };
  }

  const playerDistance = Math.abs(state.code - state.playerTotal);
  const aiDistance = Math.abs(state.code - state.aiTotal);

  if (playerDistance === aiDistance) {
    return { winner: "tie", isPerfectDefuse: false };
  }

  if (playerDistance < aiDistance) {
    return {
      winner: "player",
      isPerfectDefuse: state.playerTotal === state.code,
    };
  }

  return {
    winner: "ai",
    isPerfectDefuse: state.aiTotal === state.code,
  };
}

// Creates a new round with a rolled code and four initial charges.
export function startRound(rng: Rng): RoundState {
  const codeResult = randomInt(rng, CODE_MIN, CODE_MAX);
  const playerFirst = randomInt(codeResult.rng, CHARGE_MIN, CHARGE_MAX);
  const playerSecond = randomInt(playerFirst.rng, CHARGE_MIN, CHARGE_MAX);
  const aiFirst = randomInt(playerSecond.rng, CHARGE_MIN, CHARGE_MAX);
  const aiSecond = randomInt(aiFirst.rng, CHARGE_MIN, CHARGE_MAX);

  const playerCharges = [playerFirst.value, playerSecond.value];
  const aiCharges = [aiFirst.value, aiSecond.value];

  return {
    code: codeResult.value,
    playerCharges,
    aiCharges,
    aiHiddenChargeIndex: 1,
    playerTotal: playerCharges[0] + playerCharges[1],
    isPlayerOverloaded: false,
    aiTotal: aiCharges[0] + aiCharges[1],
    turn: "player",
    rng: aiSecond.rng,
  };
}

// Locks in the player's total and passes the round to the AI.
export function lockInPlayer(state: RoundState): RoundState {
  if (state.turn !== "player" || state.isPlayerOverloaded) {
    return state;
  }

  return {
    ...state,
    turn: "ai",
  };
}

// Adds a seeded charge to the player and records whether the new total overloads.
export function takePlayerCharge(state: RoundState): RoundState {
  if (state.turn !== "player" || state.isPlayerOverloaded) {
    return state;
  }

  const chargeResult = randomInt(state.rng, CHARGE_MIN, CHARGE_MAX);
  const playerTotal = state.playerTotal + chargeResult.value;

  return {
    ...state,
    playerCharges: [...state.playerCharges, chargeResult.value],
    playerTotal,
    isPlayerOverloaded: playerTotal > state.code,
    rng: chargeResult.rng,
  };
}
