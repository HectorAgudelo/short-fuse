import Phaser from "phaser";
import type { AiTurnState } from "../core/ai";
import { FUSE_SIZE } from "../core/config";
import type { RoundFlowState } from "../core/match";
import type { RoundState } from "../core/round";

export const PANEL_CENTER_X = 240;
const PANEL_WIDTH = 424;
const PANEL_HEIGHT = 168;
export const AI_PANEL_Y = 192;
export const PLAYER_PANEL_Y = 568;
const PANEL_LABEL_OFFSET_Y = -62;
const PANEL_TOTAL_OFFSET_Y = -22;
const PANEL_CHARGES_OFFSET_Y = 18;
const PANEL_FUSE_OFFSET_Y = 58;
export const AI_FUSE_Y = AI_PANEL_Y + PANEL_FUSE_OFFSET_Y;
export const PLAYER_FUSE_Y = PLAYER_PANEL_Y + PANEL_FUSE_OFFSET_Y;
const CHARGES_WRAP_WIDTH = 396;

const AI_TAUNT_Y = 326;
const TURN_BANNER_Y = 388;

const SUMMARY_RESULT_Y = 304;
const SUMMARY_TOTALS_Y = 340;
const SUMMARY_FUSE_Y = 370;
const SUMMARY_WRAP_WIDTH = 440;
const SUMMARY_BUTTON_Y = 432;
const SUMMARY_BUTTON_WIDTH = 260;
const SUMMARY_BUTTON_HEIGHT = 62;
const SUMMARY_NEXT_COLOR = 0x2563eb;
const SUMMARY_FINAL_COLOR = 0xd97706;
const SUMMARY_WIN_COLOR = "#4ade80";
const SUMMARY_LOSS_COLOR = "#f87171";
const SUMMARY_TIE_COLOR = "#facc15";
const SUMMARY_TOTALS_COLOR = "#ffffff";

export const PLAYER_PANEL_FILL = 0x1e293b;
export const PLAYER_COLOR_HEX = 0x38bdf8;
const PLAYER_DIM_BORDER_COLOR = 0x1d4ed8;
export const PLAYER_TEXT_COLOR = "#38bdf8";

export const AI_PANEL_FILL = 0x2b2127;
export const AI_COLOR_HEX = 0xfb923c;
const AI_DIM_BORDER_COLOR = 0x9a3412;
export const AI_TEXT_COLOR = "#fb923c";

const NEUTRAL_TEXT_COLOR = "#cbd5e1";
const UNLIT_FUSE_COLOR = 0x3f4756;
const FUSE_STROKE_COLOR = 0xffffff;
const FUSE_LABEL_OFFSET_X = -85;
const FUSE_FIRST_SEGMENT_OFFSET_X = -20;
const FUSE_SEGMENT_STEP_X = 48;
const FUSE_SEGMENT_WIDTH = 38;
const FUSE_SEGMENT_HEIGHT = 18;

const ACTIVE_BORDER_WIDTH = 4;
const INACTIVE_BORDER_WIDTH = 2;
const ACTIVE_PANEL_ALPHA = 1;
const INACTIVE_PANEL_ALPHA = 0.45;

const BUTTON_WIDTH = 204;
const BUTTON_HEIGHT = 76;
const BUTTON_Y = 704;
const TAKE_CHARGE_BUTTON_X = 130;
const LOCK_IN_BUTTON_X = 350;
const TAKE_CHARGE_COLOR = 0x2563eb;
const LOCK_IN_COLOR = 0x16a34a;
const BUTTON_STROKE_COLOR = 0xffffff;
const BUTTON_TEXT_COLOR = "#ffffff";
const ACTIVE_BUTTON_ALPHA = 1;
const DISABLED_BUTTON_ALPHA = 0.35;

const POPUP_OFFSET_X = 136;
const POPUP_CHARGE_FONT_SIZE = "30px";
const POPUP_REVEAL_FONT_SIZE = "22px";
const POPUP_STROKE_COLOR = "#0f172a";
const POPUP_STROKE_WIDTH = 4;
const POPUP_START_SCALE = 0.5;
const POPUP_PEAK_SCALE = 1.18;
const POPUP_POP_IN_MS = 130;
const POPUP_FADE_OUT_MS = 620;
const POPUP_FLOAT_OFFSET_Y = -32;

const FLASH_BORDER_WIDTH = 6;
const FLASH_BORDER_COLOR = 0xffffff;
const FLASH_DURATION_MS = 360;

type VisualElement = Phaser.GameObjects.Shape | Phaser.GameObjects.Text;

type SidePanelDisplay = {
  box: Phaser.GameObjects.Rectangle;
  totalText: Phaser.GameObjects.Text;
  chargesText: Phaser.GameObjects.Text;
  elements: VisualElement[];
};

type SidePanelConfig = {
  centerY: number;
  title: string;
  totalLabel: string;
  chargesLabel: string;
  fuseRemaining: number;
  panelFill: number;
  accentHex: number;
  accentText: string;
};

export type RoundDisplay = {
  playerPanel: SidePanelDisplay;
  aiPanel: SidePanelDisplay;
  aiTauntText: Phaser.GameObjects.Text;
  turnBannerText: Phaser.GameObjects.Text;
};

export type ActionButtonsDisplay = {
  backgrounds: Phaser.GameObjects.Rectangle[];
  labels: Phaser.GameObjects.Text[];
};

type AiDisplay = {
  chargesText: string;
  totalText: string;
};

// Draws Rookie on top, the turn banner in the middle, and the player at bottom.
export function drawRoundPanels(
  scene: Phaser.Scene,
  round: RoundState,
  playerFuse: number,
  aiFuse: number,
): RoundDisplay {
  const aiDisplay = formatAiDisplay(round, false);
  const aiPanel = drawSidePanel(scene, {
    centerY: AI_PANEL_Y,
    title: "ROOKIE (AI)",
    totalLabel: `Total: ${aiDisplay.totalText}`,
    chargesLabel: `Charges: ${aiDisplay.chargesText}`,
    fuseRemaining: aiFuse,
    panelFill: AI_PANEL_FILL,
    accentHex: AI_COLOR_HEX,
    accentText: AI_TEXT_COLOR,
  });
  const aiTauntText = drawAiTauntText(scene);
  const turnBannerText = drawTurnBannerText(scene);
  const playerPanel = drawSidePanel(scene, {
    centerY: PLAYER_PANEL_Y,
    title: "YOU",
    totalLabel: `Total: ${round.playerTotal}`,
    chargesLabel: `Charges: ${round.playerCharges.join(" + ")}`,
    fuseRemaining: playerFuse,
    panelFill: PLAYER_PANEL_FILL,
    accentHex: PLAYER_COLOR_HEX,
    accentText: PLAYER_TEXT_COLOR,
  });

  return {
    playerPanel,
    aiPanel,
    aiTauntText,
    turnBannerText,
  };
}

// Updates panel texts, turn banner, and active-side highlighting.
export function updateRoundDisplay(
  display: RoundDisplay,
  round: RoundState,
  aiTurn: AiTurnState,
  isShowingResult: boolean,
): void {
  display.playerPanel.totalText.setText(`Total: ${round.playerTotal}`);
  display.playerPanel.chargesText.setText(
    `Charges: ${round.playerCharges.join(" + ")}`,
  );
  const isAiRevealed = aiTurn.isHiddenChargeRevealed || isShowingResult;
  const aiDisplay = formatAiDisplay(round, isAiRevealed);
  display.aiPanel.totalText.setText(`Total: ${aiDisplay.totalText}`);
  display.aiPanel.chargesText.setText(`Charges: ${aiDisplay.chargesText}`);
  let tauntLabel = "";
  if (!isShowingResult && aiTurn.currentTaunt) {
    tauntLabel = `"${aiTurn.currentTaunt}"`;
  }
  display.aiTauntText.setText(tauntLabel);
  applyTurnAppearance(display, round.turn, isShowingResult);
}

// Draws the round summary lines and the continue button between the panels.
export function drawRoundSummary(
  scene: Phaser.Scene,
  flow: RoundFlowState,
  isMatchOver: boolean,
  onContinue: () => void,
): void {
  if (!flow.isShowingResult) {
    return;
  }

  scene.add
    .text(PANEL_CENTER_X, SUMMARY_RESULT_Y, flow.resultText, {
      fontFamily: "Arial",
      fontSize: "21px",
      fontStyle: "bold",
      color: getSummaryWinnerColor(flow.roundWinner),
      align: "center",
      wordWrap: { width: SUMMARY_WRAP_WIDTH },
    })
    .setOrigin(0.5);
  scene.add
    .text(PANEL_CENTER_X, SUMMARY_TOTALS_Y, flow.totalsText, {
      fontFamily: "Arial",
      fontSize: "19px",
      fontStyle: "bold",
      color: SUMMARY_TOTALS_COLOR,
      align: "center",
    })
    .setOrigin(0.5);
  scene.add
    .text(PANEL_CENTER_X, SUMMARY_FUSE_Y, flow.fuseText, {
      fontFamily: "Arial",
      fontSize: "18px",
      color: NEUTRAL_TEXT_COLOR,
      align: "center",
    })
    .setOrigin(0.5);
  drawSummaryButton(scene, isMatchOver, onContinue);
}

// Draws large touch-friendly action buttons and returns them for state updates.
export function drawActionButtons(
  scene: Phaser.Scene,
  onTakeCharge: () => void,
  onLockIn: () => void,
): ActionButtonsDisplay {
  const takeCharge = drawButton(
    scene,
    TAKE_CHARGE_BUTTON_X,
    BUTTON_Y,
    "Take charge",
    TAKE_CHARGE_COLOR,
    onTakeCharge,
  );
  const lockIn = drawButton(
    scene,
    LOCK_IN_BUTTON_X,
    BUTTON_Y,
    "Lock in",
    LOCK_IN_COLOR,
    onLockIn,
  );

  return {
    backgrounds: [takeCharge.background, lockIn.background],
    labels: [takeCharge.label, lockIn.label],
  };
}

// Dims or restores the action buttons based on whether the player can act.
export function updateActionButtons(
  buttons: ActionButtonsDisplay,
  isEnabled: boolean,
): void {
  const alpha = isEnabled ? ACTIVE_BUTTON_ALPHA : DISABLED_BUTTON_ALPHA;
  for (const background of buttons.backgrounds) {
    background.setAlpha(alpha);
    if (isEnabled) {
      background.setInteractive({ useHandCursor: true });
    } else {
      background.disableInteractive();
    }
  }
  for (const label of buttons.labels) {
    label.setAlpha(alpha);
  }
}

// Shows a floating popup next to a side's total that pops in and fades out.
export function showSidePopup(
  scene: Phaser.Scene,
  side: "player" | "ai",
  text: string,
  isReveal = false,
): void {
  const panelY = side === "player" ? PLAYER_PANEL_Y : AI_PANEL_Y;
  const startY = panelY + PANEL_TOTAL_OFFSET_Y;
  const color = side === "player" ? PLAYER_TEXT_COLOR : AI_TEXT_COLOR;
  const fontSize = isReveal ? POPUP_REVEAL_FONT_SIZE : POPUP_CHARGE_FONT_SIZE;

  const popup = scene.add
    .text(PANEL_CENTER_X + POPUP_OFFSET_X, startY, text, {
      fontFamily: "Arial",
      fontSize,
      fontStyle: "bold",
      color,
      stroke: POPUP_STROKE_COLOR,
      strokeThickness: POPUP_STROKE_WIDTH,
    })
    .setOrigin(0.5)
    .setScale(POPUP_START_SCALE);

  animateSidePopup(scene, popup, startY);
}

// Briefly flashes a bright border over the panel that received a charge.
export function flashPanelBorder(
  scene: Phaser.Scene,
  side: "player" | "ai",
): void {
  const panelY = side === "player" ? PLAYER_PANEL_Y : AI_PANEL_Y;
  const flashBox = scene.add
    .rectangle(PANEL_CENTER_X, panelY, PANEL_WIDTH, PANEL_HEIGHT)
    .setStrokeStyle(FLASH_BORDER_WIDTH, FLASH_BORDER_COLOR);

  scene.tweens.add({
    targets: flashBox,
    alpha: 0,
    duration: FLASH_DURATION_MS,
    ease: "Quad.easeOut",
    onComplete: () => {
      if (flashBox.scene) {
        flashBox.destroy();
      }
    },
  });
}

function animateSidePopup(
  scene: Phaser.Scene,
  popup: Phaser.GameObjects.Text,
  startY: number,
): void {
  scene.tweens.add({
    targets: popup,
    scale: POPUP_PEAK_SCALE,
    duration: POPUP_POP_IN_MS,
    ease: "Back.easeOut",
  });
  scene.tweens.add({
    targets: popup,
    y: startY + POPUP_FLOAT_OFFSET_Y,
    scale: 1,
    alpha: 0,
    delay: POPUP_POP_IN_MS,
    duration: POPUP_FADE_OUT_MS,
    ease: "Quad.easeOut",
    onComplete: () => {
      if (popup.scene) {
        popup.destroy();
      }
    },
  });
}

function applyTurnAppearance(
  display: RoundDisplay,
  turn: RoundState["turn"],
  isShowingResult: boolean,
): void {
  if (isShowingResult) {
    display.turnBannerText.setText("");
    stylePanelState(
      display.playerPanel,
      INACTIVE_BORDER_WIDTH,
      PLAYER_COLOR_HEX,
      ACTIVE_PANEL_ALPHA,
    );
    stylePanelState(
      display.aiPanel,
      INACTIVE_BORDER_WIDTH,
      AI_COLOR_HEX,
      ACTIVE_PANEL_ALPHA,
    );
    return;
  }

  if (turn === "player") {
    display.turnBannerText.setText("YOUR TURN");
    display.turnBannerText.setColor(PLAYER_TEXT_COLOR);
    stylePanelState(
      display.playerPanel,
      ACTIVE_BORDER_WIDTH,
      PLAYER_COLOR_HEX,
      ACTIVE_PANEL_ALPHA,
    );
    stylePanelState(
      display.aiPanel,
      INACTIVE_BORDER_WIDTH,
      AI_DIM_BORDER_COLOR,
      INACTIVE_PANEL_ALPHA,
    );
    return;
  }

  display.turnBannerText.setText("ROOKIE'S TURN");
  display.turnBannerText.setColor(AI_TEXT_COLOR);
  stylePanelState(
    display.aiPanel,
    ACTIVE_BORDER_WIDTH,
    AI_COLOR_HEX,
    ACTIVE_PANEL_ALPHA,
  );
  stylePanelState(
    display.playerPanel,
    INACTIVE_BORDER_WIDTH,
    PLAYER_DIM_BORDER_COLOR,
    INACTIVE_PANEL_ALPHA,
  );
}

function stylePanelState(
  panel: SidePanelDisplay,
  borderWidth: number,
  borderColor: number,
  alpha: number,
): void {
  panel.box.setStrokeStyle(borderWidth, borderColor);
  for (const element of panel.elements) {
    element.setAlpha(alpha);
  }
}

function drawSidePanel(
  scene: Phaser.Scene,
  config: SidePanelConfig,
): SidePanelDisplay {
  const box = scene.add
    .rectangle(
      PANEL_CENTER_X,
      config.centerY,
      PANEL_WIDTH,
      PANEL_HEIGHT,
      config.panelFill,
    )
    .setStrokeStyle(INACTIVE_BORDER_WIDTH, config.accentHex);
  const titleText = scene.add
    .text(PANEL_CENTER_X, config.centerY + PANEL_LABEL_OFFSET_Y, config.title, {
      fontFamily: "Arial",
      fontSize: "22px",
      fontStyle: "bold",
      color: config.accentText,
    })
    .setOrigin(0.5);
  const totalText = scene.add
    .text(
      PANEL_CENTER_X,
      config.centerY + PANEL_TOTAL_OFFSET_Y,
      config.totalLabel,
      {
        fontFamily: "Arial",
        fontSize: "32px",
        fontStyle: "bold",
        color: config.accentText,
      },
    )
    .setOrigin(0.5);
  const chargesText = scene.add
    .text(
      PANEL_CENTER_X,
      config.centerY + PANEL_CHARGES_OFFSET_Y,
      config.chargesLabel,
      {
        fontFamily: "Arial",
        fontSize: "19px",
        color: NEUTRAL_TEXT_COLOR,
        align: "center",
        wordWrap: { width: CHARGES_WRAP_WIDTH },
      },
    )
    .setOrigin(0.5);
  const fuseElements = drawFuseRow(
    scene,
    PANEL_CENTER_X,
    config.centerY + PANEL_FUSE_OFFSET_Y,
    config.fuseRemaining,
    config.accentHex,
  );

  return {
    box,
    totalText,
    chargesText,
    elements: [box, titleText, totalText, chargesText, ...fuseElements],
  };
}

function drawAiTauntText(scene: Phaser.Scene): Phaser.GameObjects.Text {
  return scene.add
    .text(PANEL_CENTER_X, AI_TAUNT_Y, "", {
      fontFamily: "Arial",
      fontSize: "19px",
      fontStyle: "italic",
      color: AI_TEXT_COLOR,
      align: "center",
      wordWrap: { width: PANEL_WIDTH },
    })
    .setOrigin(0.5);
}

function drawTurnBannerText(scene: Phaser.Scene): Phaser.GameObjects.Text {
  return scene.add
    .text(PANEL_CENTER_X, TURN_BANNER_Y, "", {
      fontFamily: "Arial",
      fontSize: "28px",
      fontStyle: "bold",
      color: PLAYER_TEXT_COLOR,
      align: "center",
    })
    .setOrigin(0.5);
}

function formatAiDisplay(
  round: RoundState,
  isHiddenChargeRevealed: boolean,
): AiDisplay {
  const isChargeHidden = !isHiddenChargeRevealed;
  const chargeLabels: string[] = [];
  let visibleTotal = 0;

  for (let index = 0; index < round.aiCharges.length; index += 1) {
    if (isChargeHidden && index === round.aiHiddenChargeIndex) {
      chargeLabels.push("??");
    } else {
      const charge = round.aiCharges[index];
      chargeLabels.push(String(charge));
      visibleTotal += charge;
    }
  }

  let totalText = `${visibleTotal}`;
  if (isChargeHidden) {
    totalText = `${visibleTotal} + ??`;
  }

  return {
    chargesText: chargeLabels.join(" + "),
    totalText,
  };
}

// Draws a labeled 3-segment fuse row in the given side's lit color.
export function drawFuseRow(
  scene: Phaser.Scene,
  centerX: number,
  centerY: number,
  fuseRemaining: number,
  litColor: number,
): VisualElement[] {
  const elements: VisualElement[] = [];
  const fuseLabel = scene.add
    .text(centerX + FUSE_LABEL_OFFSET_X, centerY, "Fuse:", {
      fontFamily: "Arial",
      fontSize: "18px",
      color: NEUTRAL_TEXT_COLOR,
    })
    .setOrigin(0.5);
  elements.push(fuseLabel);

  for (let index = 0; index < FUSE_SIZE; index += 1) {
    const isLit = index < fuseRemaining;
    const fillColor = isLit ? litColor : UNLIT_FUSE_COLOR;
    const segmentX =
      centerX + FUSE_FIRST_SEGMENT_OFFSET_X + index * FUSE_SEGMENT_STEP_X;
    const segment = scene.add
      .rectangle(
        segmentX,
        centerY,
        FUSE_SEGMENT_WIDTH,
        FUSE_SEGMENT_HEIGHT,
        fillColor,
      )
      .setStrokeStyle(INACTIVE_BORDER_WIDTH, FUSE_STROKE_COLOR);
    elements.push(segment);
  }

  return elements;
}

function getSummaryWinnerColor(winner: RoundFlowState["roundWinner"]): string {
  if (winner === "player") {
    return SUMMARY_WIN_COLOR;
  }
  if (winner === "ai") {
    return SUMMARY_LOSS_COLOR;
  }
  return SUMMARY_TIE_COLOR;
}

function drawSummaryButton(
  scene: Phaser.Scene,
  isMatchOver: boolean,
  onContinue: () => void,
): void {
  const label = isMatchOver ? "See result" : "Next round";
  const fillColor = isMatchOver ? SUMMARY_FINAL_COLOR : SUMMARY_NEXT_COLOR;

  scene.add
    .rectangle(
      PANEL_CENTER_X,
      SUMMARY_BUTTON_Y,
      SUMMARY_BUTTON_WIDTH,
      SUMMARY_BUTTON_HEIGHT,
      fillColor,
    )
    .setStrokeStyle(INACTIVE_BORDER_WIDTH, BUTTON_STROKE_COLOR)
    .setInteractive({ useHandCursor: true })
    .on("pointerdown", onContinue);
  scene.add
    .text(PANEL_CENTER_X, SUMMARY_BUTTON_Y, label, {
      fontFamily: "Arial",
      fontSize: "23px",
      fontStyle: "bold",
      color: BUTTON_TEXT_COLOR,
    })
    .setOrigin(0.5);
}

function drawButton(
  scene: Phaser.Scene,
  centerX: number,
  centerY: number,
  label: string,
  fillColor: number,
  onClick: () => void,
): {
  background: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text;
} {
  const background = scene.add
    .rectangle(centerX, centerY, BUTTON_WIDTH, BUTTON_HEIGHT, fillColor)
    .setStrokeStyle(INACTIVE_BORDER_WIDTH, BUTTON_STROKE_COLOR)
    .setInteractive({ useHandCursor: true })
    .on("pointerdown", onClick);
  const labelText = scene.add
    .text(centerX, centerY, label, {
      fontFamily: "Arial",
      fontSize: "24px",
      fontStyle: "bold",
      color: BUTTON_TEXT_COLOR,
    })
    .setOrigin(0.5);

  return { background, label: labelText };
}
