import Phaser from "phaser";
import { advanceAiTurn, createAiTurnState, type AiTurnState } from "../core/ai";
import {
  advanceRoundFlow,
  createRoundFlowState,
  startMatch,
  type MatchState,
  type RoundFlowState,
} from "../core/match";
import { createRng } from "../core/rng";
import {
  lockInPlayer,
  startRound,
  takePlayerCharge,
  type RoundState,
} from "../core/round";
import { getChargeShake } from "../core/shake";
import {
  advanceTickTimer,
  createTickTimer,
  getRoundOutcomeCue,
  type TickTimerState,
} from "../core/sound";
import {
  advanceDecisionTimer,
  createDecisionTimer,
  getTimerProgress,
  shouldShowTimerWarning,
  stopDecisionTimer,
  type DecisionTimerState,
} from "../core/timer";
import { playRoundOutcomeFeedback, playSoundCue } from "./GameAudio";
import {
  drawActionButtons,
  drawRoundPanels,
  flashPanelBorder,
  showSidePopup,
  updateActionButtons,
  updateRoundDisplay,
  type ActionButtonsDisplay,
  type RoundDisplay,
} from "./GameSceneUi";

export type GameSceneData = {
  seed?: number;
};

type PendingPopup = {
  side: "player" | "ai";
  text: string;
  isReveal: boolean;
  shouldFlash: boolean;
};

const INITIAL_SEED = 54321;
const MILLISECONDS_PER_SECOND = 1000;
const CENTER_X = 240;
const BOMB_BOX_Y = 64;
const BOMB_BOX_WIDTH = 220;
const BOMB_BOX_HEIGHT = 92;
const BOMB_LABEL_Y = 36;
const BOMB_VALUE_Y = 78;
const BOMB_BOX_FILL = 0x2c323d;
const BOMB_ACCENT_HEX = 0xf59e0b;
const BOMB_ACCENT_TEXT = "#f59e0b";
const RESULT_BANNER_Y = 372;
const RESULT_WRAP_WIDTH = 440;
const TIMER_BAR_X = CENTER_X;
const TIMER_BAR_Y = 712;
const TIMER_BAR_WIDTH = 424;
const TIMER_BAR_HEIGHT = 20;
const TIMER_BAR_INSET = 2;
const TIMER_NORMAL_COLOR = 0x38bdf8;
const TIMER_WARNING_COLOR = 0xef4444;

export class GameScene extends Phaser.Scene {
  private matchSeed: number = INITIAL_SEED;
  private hasUsedUrlSeed: boolean = false;
  private matchState!: MatchState;
  private roundState!: RoundState;
  private decisionTimer!: DecisionTimerState;
  private tickTimer!: TickTimerState;
  private aiTurnState!: AiTurnState;
  private roundFlow!: RoundFlowState;
  private roundDisplay?: RoundDisplay;
  private actionButtons?: ActionButtonsDisplay;
  private timerBarFill?: Phaser.GameObjects.Rectangle;
  private pendingPopups: PendingPopup[] = [];

  constructor() {
    super({ key: "GameScene" });
  }

  init(data?: GameSceneData): void {
    const initialUrlSeed = this.consumeInitialUrlSeed();
    this.matchSeed = initialUrlSeed ?? data?.seed ?? INITIAL_SEED;
  }

  private consumeInitialUrlSeed(): number | null {
    if (this.hasUsedUrlSeed) {
      return null;
    }
    this.hasUsedUrlSeed = true;
    return readUrlSeed();
  }

  create(): void {
    this.pendingPopups = [];
    this.matchState = startMatch();
    this.roundState = startRound(createRng(this.matchSeed));
    this.decisionTimer = createDecisionTimer();
    this.tickTimer = createTickTimer(this.roundState);
    this.aiTurnState = createAiTurnState();
    this.roundFlow = createRoundFlowState();

    this.renderRoundScreen();
    this.bindKeyboardControls();
  }

  update(_time: number, deltaMs: number): void {
    const elapsedSeconds = deltaMs / MILLISECONDS_PER_SECOND;
    let aiLeftoverSeconds = 0;
    if (!this.roundFlow.isShowingResult) {
      this.updateDecisionTimer(elapsedSeconds);
      this.updateTickSound(elapsedSeconds);
      aiLeftoverSeconds = this.updateAiTurn(elapsedSeconds);
    }
    this.updateRoundFlow(elapsedSeconds, aiLeftoverSeconds);
    this.flushPendingPopups();
  }

  private renderRoundScreen(): void {
    this.clearRoundScreen();
    this.drawBombCode(this.roundState.code);
    this.drawRoundResultBanner();
    this.roundDisplay = drawRoundPanels(
      this,
      this.roundState,
      this.matchState.playerFuse,
      this.matchState.aiFuse,
    );
    this.actionButtons = drawActionButtons(
      this,
      () => this.handleTakeCharge(),
      () => this.handleLockIn(),
    );
    this.refreshRoundDisplay();
    this.drawTimerBar();
    this.refreshTimerBar();
  }

  private clearRoundScreen(): void {
    this.tweens.killAll();
    const existingObjects = [...this.children.list];
    for (const gameObject of existingObjects) {
      gameObject.destroy();
    }
    this.roundDisplay = undefined;
    this.actionButtons = undefined;
    this.timerBarFill = undefined;
  }

  private updateDecisionTimer(elapsedSeconds: number): void {
    const step = advanceDecisionTimer(
      this.decisionTimer,
      this.roundState,
      elapsedSeconds,
    );
    this.decisionTimer = step.timer;
    if (step.hasExpired) {
      this.roundState = step.round;
      this.queueChargeFeedback("player", this.roundState.playerCharges);
      this.refreshRoundDisplay();
    }
    this.refreshTimerBar();
  }

  private updateTickSound(elapsedSeconds: number): void {
    const step = advanceTickTimer(
      this.tickTimer,
      this.roundState,
      elapsedSeconds,
    );
    this.tickTimer = step.timer;
    if (step.shouldPlayTick) {
      playSoundCue(this, "tick");
    }
  }

  private updateAiTurn(elapsedSeconds: number): number {
    const wasRevealed = this.aiTurnState.isHiddenChargeRevealed;
    const previousAiCount = this.roundState.aiCharges.length;
    const step = advanceAiTurn(
      this.aiTurnState,
      this.roundState,
      elapsedSeconds,
    );
    this.aiTurnState = step.aiTurn;
    if (step.hasChanged) {
      this.roundState = step.round;
      if (!wasRevealed && this.aiTurnState.isHiddenChargeRevealed) {
        this.queueHiddenRevealPopup();
      }
      if (this.roundState.aiCharges.length > previousAiCount) {
        this.queueChargeFeedback("ai", this.roundState.aiCharges);
      }
      this.refreshRoundDisplay();
    }
    return step.leftoverSeconds;
  }

  private updateRoundFlow(
    elapsedSeconds: number,
    initialLeftoverSeconds: number,
  ): void {
    const step = advanceRoundFlow(
      this.matchState,
      this.roundState,
      this.roundFlow,
      this.aiTurnState.isTurnComplete,
      elapsedSeconds,
      initialLeftoverSeconds,
    );
    this.matchState = step.match;
    this.roundState = step.round;
    this.roundFlow = step.flow;

    if (step.outcome === "round-resolved") {
      this.renderRoundScreen();
      const cue = getRoundOutcomeCue(this.roundState, this.matchState);
      playRoundOutcomeFeedback(this, cue);
    } else if (step.outcome === "next-round") {
      this.pendingPopups = [];
      this.decisionTimer = createDecisionTimer();
      this.tickTimer = createTickTimer(this.roundState);
      this.aiTurnState = createAiTurnState();
      this.renderRoundScreen();
      if (step.leftoverSeconds > 0) {
        this.updateDecisionTimer(step.leftoverSeconds);
        this.updateTickSound(step.leftoverSeconds);
      }
    } else if (step.outcome === "match-over") {
      this.pendingPopups = [];
      this.scene.start("MatchOverScene", {
        winner: this.matchState.matchWinner,
      });
    }
  }

  private handleTakeCharge(): void {
    if (
      this.roundFlow.isShowingResult ||
      this.roundState.turn !== "player" ||
      this.roundState.isPlayerOverloaded
    ) {
      return;
    }
    this.roundState = takePlayerCharge(this.roundState);
    this.queueChargeFeedback("player", this.roundState.playerCharges);
    if (this.roundState.isPlayerOverloaded) {
      this.decisionTimer = stopDecisionTimer(this.decisionTimer);
    } else {
      this.decisionTimer = createDecisionTimer();
      this.flushPendingPopups();
    }
    this.refreshRoundDisplay();
    this.refreshTimerBar();
  }

  private queueChargeFeedback(side: "player" | "ai", charges: number[]): void {
    const latestCharge = charges[charges.length - 1];
    if (latestCharge === undefined) {
      return;
    }
    const shake = getChargeShake(latestCharge);
    this.cameras.main.shake(shake.durationMs, shake.intensity, true);
    this.pendingPopups.push({
      side,
      text: `+${latestCharge}`,
      isReveal: false,
      shouldFlash: true,
    });
  }

  private queueHiddenRevealPopup(): void {
    const hiddenCharge =
      this.roundState.aiCharges[this.roundState.aiHiddenChargeIndex];
    if (hiddenCharge === undefined) {
      return;
    }
    this.pendingPopups.push({
      side: "ai",
      text: `Reveals ${hiddenCharge}`,
      isReveal: true,
      shouldFlash: false,
    });
  }

  private flushPendingPopups(): void {
    const queued = this.pendingPopups;
    this.pendingPopups = [];
    for (const item of queued) {
      showSidePopup(this, item.side, item.text, item.isReveal);
      if (item.shouldFlash) {
        flashPanelBorder(this, item.side);
      }
    }
  }

  private handleLockIn(): void {
    if (
      this.roundFlow.isShowingResult ||
      this.roundState.turn !== "player" ||
      this.roundState.isPlayerOverloaded
    ) {
      return;
    }
    this.roundState = lockInPlayer(this.roundState);
    this.decisionTimer = stopDecisionTimer(this.decisionTimer);
    this.refreshRoundDisplay();
    this.refreshTimerBar();
  }

  private refreshRoundDisplay(): void {
    if (this.roundDisplay) {
      updateRoundDisplay(
        this.roundDisplay,
        this.roundState,
        this.aiTurnState,
        this.roundFlow.isShowingResult,
      );
    }
    if (this.actionButtons) {
      const canPlayerAct =
        !this.roundFlow.isShowingResult &&
        this.roundState.turn === "player" &&
        !this.roundState.isPlayerOverloaded;
      updateActionButtons(this.actionButtons, canPlayerAct);
    }
  }

  private drawRoundResultBanner(): void {
    if (!this.roundFlow.resultText) {
      return;
    }
    let color = "#facc15";
    if (this.roundFlow.roundWinner === "player") {
      color = "#4ade80";
    } else if (this.roundFlow.roundWinner === "ai") {
      color = "#f87171";
    }
    this.add
      .text(CENTER_X, RESULT_BANNER_Y, this.roundFlow.resultText, {
        fontFamily: "Arial",
        fontSize: "22px",
        fontStyle: "bold",
        color,
        align: "center",
        wordWrap: { width: RESULT_WRAP_WIDTH },
      })
      .setOrigin(0.5);
  }

  private drawTimerBar(): void {
    const fillLeftX = TIMER_BAR_X - TIMER_BAR_WIDTH / 2 + TIMER_BAR_INSET;
    const fillWidth = TIMER_BAR_WIDTH - TIMER_BAR_INSET * 2;
    const fillHeight = TIMER_BAR_HEIGHT - TIMER_BAR_INSET * 2;

    this.add
      .rectangle(
        TIMER_BAR_X,
        TIMER_BAR_Y,
        TIMER_BAR_WIDTH,
        TIMER_BAR_HEIGHT,
        0x2c323d,
      )
      .setStrokeStyle(2, 0xffffff);
    this.timerBarFill = this.add
      .rectangle(
        fillLeftX,
        TIMER_BAR_Y,
        fillWidth,
        fillHeight,
        TIMER_NORMAL_COLOR,
      )
      .setOrigin(0, 0.5);
  }

  private refreshTimerBar(): void {
    if (!this.timerBarFill) {
      return;
    }
    this.timerBarFill.scaleX = getTimerProgress(this.decisionTimer);
    if (shouldShowTimerWarning(this.decisionTimer)) {
      this.timerBarFill.setFillStyle(TIMER_WARNING_COLOR);
    } else {
      this.timerBarFill.setFillStyle(TIMER_NORMAL_COLOR);
    }
  }

  private bindKeyboardControls(): void {
    this.input.keyboard?.removeAllListeners("keydown-SPACE");
    this.input.keyboard?.removeAllListeners("keydown-ENTER");
    this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, true);
    this.input.keyboard?.on("keydown-SPACE", () => {
      this.handleTakeCharge();
    });
    this.input.keyboard?.on("keydown-ENTER", () => {
      this.handleLockIn();
    });
  }

  private drawBombCode(code: number): void {
    this.add
      .rectangle(
        CENTER_X,
        BOMB_BOX_Y,
        BOMB_BOX_WIDTH,
        BOMB_BOX_HEIGHT,
        BOMB_BOX_FILL,
      )
      .setStrokeStyle(3, BOMB_ACCENT_HEX);
    this.add
      .text(CENTER_X, BOMB_LABEL_Y, "BOMB CODE", {
        fontFamily: "Arial",
        fontSize: "17px",
        color: BOMB_ACCENT_TEXT,
      })
      .setOrigin(0.5);
    this.add
      .text(CENTER_X, BOMB_VALUE_Y, String(code), {
        fontFamily: "Arial",
        fontSize: "44px",
        fontStyle: "bold",
        color: "#ffffff",
      })
      .setOrigin(0.5);
  }
}

function readUrlSeed(): number | null {
  const rawSeed = new URLSearchParams(window.location.search).get("seed");
  if (rawSeed === null || rawSeed.trim() === "") {
    return null;
  }
  const parsedSeed = Number(rawSeed);
  if (!Number.isSafeInteger(parsedSeed)) {
    return null;
  }
  return parsedSeed;
}
