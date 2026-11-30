import Phaser from "phaser";
import { createMatchStats, type MatchStats } from "../core/stats";
import {
  AI_COLOR_HEX,
  AI_PANEL_FILL,
  AI_TEXT_COLOR,
  drawFuseRow,
  PANEL_CENTER_X,
  PLAYER_COLOR_HEX,
  PLAYER_PANEL_FILL,
  PLAYER_TEXT_COLOR,
} from "./GameSceneUi";

const MILLISECONDS_PER_SECOND = 1000;
const INPUT_GUARD_SECONDS = 0.5;
const CARD_WIDTH = 420;
const CARD_FILL = 0x2c323d;
const HEADER_CARD_Y = 146;
const HEADER_CARD_HEIGHT = 140;
const HEADER_BORDER_COLOR = 0xf59e0b;
const HEADER_TITLE_Y = 120;
const HEADER_WINNER_Y = 176;
const WIN_TEXT_COLOR = "#4ade80";
const LOSS_TEXT_COLOR = "#f87171";

const AI_FUSE_ROW_Y = 270;
const PLAYER_FUSE_ROW_Y = 340;
const FUSE_ROW_HEIGHT = 56;
const FUSE_SIDE_LABEL_X = 52;
const FUSE_WIDGET_CENTER_X = 296;

const STATS_CARD_Y = 470;
const STATS_CARD_HEIGHT = 156;
const STATS_BORDER_COLOR = 0x475569;
const STATS_LINE_STEP_Y = 36;
const PRIMARY_TEXT_COLOR = "#ffffff";
const SECONDARY_TEXT_COLOR = "#cbd5e1";

const PLAY_AGAIN_Y = 624;
const PLAY_AGAIN_WIDTH = 280;
const PLAY_AGAIN_HEIGHT = 76;
const PLAY_AGAIN_COLOR = 0x2563eb;
const BUTTON_BORDER_COLOR = 0xffffff;

export type MatchOverData = {
  winner?: "player" | "ai" | null;
  playerFuse?: number;
  aiFuse?: number;
  stats?: MatchStats;
};

export class MatchOverScene extends Phaser.Scene {
  private winner: "player" | "ai" | null = null;
  private playerFuse: number = 0;
  private aiFuse: number = 0;
  private stats: MatchStats = createMatchStats();
  private elapsedSeconds: number = 0;

  constructor() {
    super({ key: "MatchOverScene" });
  }

  init(data?: MatchOverData): void {
    this.winner = data?.winner ?? null;
    this.playerFuse = data?.playerFuse ?? 0;
    this.aiFuse = data?.aiFuse ?? 0;
    this.stats = data?.stats ?? createMatchStats();
  }

  create(): void {
    this.elapsedSeconds = 0;
    this.drawHeaderCard();
    this.drawFinalFuses();
    this.drawStatsCard();
    this.drawPlayAgainButton();
    this.bindKeyboardShortcuts();
  }

  update(_time: number, deltaMs: number): void {
    this.elapsedSeconds += deltaMs / MILLISECONDS_PER_SECOND;
  }

  private drawHeaderCard(): void {
    const isPlayerWinner = this.winner === "player";
    const winnerLabel = isPlayerWinner
      ? "You win the match!"
      : "Rookie wins the match!";
    const winnerColor = isPlayerWinner ? WIN_TEXT_COLOR : LOSS_TEXT_COLOR;

    this.add
      .rectangle(
        PANEL_CENTER_X,
        HEADER_CARD_Y,
        CARD_WIDTH,
        HEADER_CARD_HEIGHT,
        CARD_FILL,
      )
      .setStrokeStyle(3, HEADER_BORDER_COLOR);
    this.add
      .text(PANEL_CENTER_X, HEADER_TITLE_Y, "MATCH OVER", {
        fontFamily: "Arial",
        fontSize: "44px",
        fontStyle: "bold",
        color: PRIMARY_TEXT_COLOR,
      })
      .setOrigin(0.5);
    this.add
      .text(PANEL_CENTER_X, HEADER_WINNER_Y, winnerLabel, {
        fontFamily: "Arial",
        fontSize: "26px",
        fontStyle: "bold",
        color: winnerColor,
      })
      .setOrigin(0.5);
  }

  private drawFinalFuses(): void {
    this.drawSideFuseStrip(
      AI_FUSE_ROW_Y,
      "ROOKIE",
      this.aiFuse,
      AI_PANEL_FILL,
      AI_COLOR_HEX,
      AI_TEXT_COLOR,
    );
    this.drawSideFuseStrip(
      PLAYER_FUSE_ROW_Y,
      "YOU",
      this.playerFuse,
      PLAYER_PANEL_FILL,
      PLAYER_COLOR_HEX,
      PLAYER_TEXT_COLOR,
    );
  }

  private drawSideFuseStrip(
    centerY: number,
    sideLabel: string,
    fuseRemaining: number,
    panelFill: number,
    accentHex: number,
    accentText: string,
  ): void {
    this.add
      .rectangle(
        PANEL_CENTER_X,
        centerY,
        CARD_WIDTH,
        FUSE_ROW_HEIGHT,
        panelFill,
      )
      .setStrokeStyle(2, accentHex);
    this.add
      .text(FUSE_SIDE_LABEL_X, centerY, sideLabel, {
        fontFamily: "Arial",
        fontSize: "19px",
        fontStyle: "bold",
        color: accentText,
      })
      .setOrigin(0, 0.5);
    drawFuseRow(this, FUSE_WIDGET_CENTER_X, centerY, fuseRemaining, accentHex);
  }

  private drawStatsCard(): void {
    const statLines = buildStatLines(this.stats);
    const firstLineY =
      STATS_CARD_Y - ((statLines.length - 1) * STATS_LINE_STEP_Y) / 2;

    this.add
      .rectangle(
        PANEL_CENTER_X,
        STATS_CARD_Y,
        CARD_WIDTH,
        STATS_CARD_HEIGHT,
        CARD_FILL,
      )
      .setStrokeStyle(2, STATS_BORDER_COLOR);

    for (let index = 0; index < statLines.length; index += 1) {
      const lineY = firstLineY + index * STATS_LINE_STEP_Y;
      const isPrimaryLine = index === 0;
      this.add
        .text(PANEL_CENTER_X, lineY, statLines[index], {
          fontFamily: "Arial",
          fontSize: isPrimaryLine ? "22px" : "19px",
          fontStyle: isPrimaryLine ? "bold" : "normal",
          color: isPrimaryLine ? PRIMARY_TEXT_COLOR : SECONDARY_TEXT_COLOR,
        })
        .setOrigin(0.5);
    }
  }

  private drawPlayAgainButton(): void {
    this.add
      .rectangle(
        PANEL_CENTER_X,
        PLAY_AGAIN_Y,
        PLAY_AGAIN_WIDTH,
        PLAY_AGAIN_HEIGHT,
        PLAY_AGAIN_COLOR,
      )
      .setStrokeStyle(2, BUTTON_BORDER_COLOR)
      .setInteractive({ useHandCursor: true })
      .on("pointerdown", () => {
        this.startNewMatch();
      });
    this.add
      .text(PANEL_CENTER_X, PLAY_AGAIN_Y, "Play again", {
        fontFamily: "Arial",
        fontSize: "26px",
        fontStyle: "bold",
        color: PRIMARY_TEXT_COLOR,
      })
      .setOrigin(0.5);
  }

  private startNewMatch(): void {
    if (this.elapsedSeconds < INPUT_GUARD_SECONDS) {
      return;
    }
    this.scene.start("GameScene", { seed: Date.now() });
  }

  private bindKeyboardShortcuts(): void {
    this.input.keyboard?.removeAllListeners("keydown-ENTER");
    this.input.keyboard?.on("keydown-ENTER", () => {
      this.startNewMatch();
    });
  }
}

function buildStatLines(stats: MatchStats): string[] {
  const lines = [
    `Rounds won: You ${stats.playerRoundsWon} · Rookie ${stats.aiRoundsWon}`,
  ];

  if (stats.ties > 0) {
    lines.push(`Ties: ${stats.ties}`);
  }

  if (stats.playerPerfectDefuses + stats.aiPerfectDefuses > 0) {
    lines.push(
      `Perfect defuses: You ${stats.playerPerfectDefuses} · Rookie ${stats.aiPerfectDefuses}`,
    );
  }

  return lines;
}
