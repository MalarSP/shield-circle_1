"use strict";

/**
 * Shield Circle — Canvas Initialization & Reusable Drawing Setup
 */

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

let canvas = null;
let ctx = null;

/**
 * Finds the canvas element, sets its dimensions, and obtains the 2D context.
 * @param {string} canvasId
 * @param {number} width
 * @param {number} height
 * @returns {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D } | null}
 */
function initCanvas(canvasId, width, height) {
  const element = document.getElementById(canvasId);
  if (!(element instanceof HTMLCanvasElement)) {
    console.error(`Shield Circle: Canvas element #${canvasId} not found.`);
    return null;
  }

  element.width = width;
  element.height = height;

  const context = element.getContext("2d");
  if (!context) {
    console.error("Shield Circle: 2D rendering context is unavailable.");
    return null;
  }

  return { canvas: element, ctx: context };
}

/**
 * Clears the entire canvas before drawing a new frame.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 */
function clearCanvas(context, width, height) {
  context.clearRect(0, 0, width, height);
}

/**
 * Draws the dark arcade arena background, concentric guide rings, and frame.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 */
function drawBackground(context, width, height) {
  const centerX = width / 2;
  const centerY = height / 2;

  const bgGradient = context.createRadialGradient(
    centerX,
    centerY,
    20,
    centerX,
    centerY,
    width * 0.65
  );
  bgGradient.addColorStop(0, "#13203d");
  bgGradient.addColorStop(0.6, "#0b1224");
  bgGradient.addColorStop(1, "#070b17");

  context.fillStyle = bgGradient;
  context.fillRect(0, 0, width, height);

  // Concentric arena guide rings
  context.strokeStyle = "rgba(56, 189, 248, 0.14)";
  context.lineWidth = 1.5;
  for (const radius of [70, 140, 210]) {
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.stroke();
  }

  // Inner screen frame border
  context.strokeStyle = "rgba(56, 189, 248, 0.2)";
  context.lineWidth = 2;
  context.strokeRect(16, 16, width - 32, height - 32);
}

/**
 * Reusable main drawing function for rendering a game frame.
 * Safe to call repeatedly across frames without leaking canvas state.
 * @param {CanvasRenderingContext2D | null} [context=ctx]
 * @param {number} [width=CANVAS_WIDTH]
 * @param {number} [height=CANVAS_HEIGHT]
 */
function drawGame(context = ctx, width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
  if (!context) {
    return;
  }

  const centerX = width / 2;
  const centerY = height / 2;

  context.save();
  clearCanvas(context, width, height);
  drawBackground(context, width, height);

  context.textAlign = "center";
  context.textBaseline = "middle";

  context.fillStyle = "#f8fafc";
  context.font = "700 32px system-ui, -apple-system, sans-serif";
  context.fillText("SHIELD CIRCLE", centerX, centerY - 18);

  context.fillStyle = "#38bdf8";
  context.font = "500 15px system-ui, -apple-system, sans-serif";
  context.fillText("GAME SCREEN READY", centerX, centerY + 18);
  context.restore();
}

/**
 * Bootstraps the canvas and performs the initial render.
 */
function init() {
  const initialized = initCanvas("game-canvas", CANVAS_WIDTH, CANVAS_HEIGHT);
  if (!initialized) {
    return;
  }

  canvas = initialized.canvas;
  ctx = initialized.ctx;

  drawGame(ctx, canvas.width, canvas.height);
}

document.addEventListener("DOMContentLoaded", init);
