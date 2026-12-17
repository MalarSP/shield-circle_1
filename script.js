"use strict";

/**
 * Shield Circle — Single-Screen Canvas Setup
 * Establishes the visible HTML5 Canvas game screen without gameplay logic.
 */

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

/**
 * Initializes the canvas element, 2D context, and initial game screen frame.
 */
function init() {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    console.error("Shield Circle: Canvas element #game-canvas not found.");
    return;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    console.error("Shield Circle: 2D rendering context is unavailable.");
    return;
  }

  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;

  renderGameScreen(ctx, canvas.width, canvas.height);
}

/**
 * Draws a crisp, clearly visible arcade game screen layout on the canvas.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function renderGameScreen(ctx, width, height) {
  const centerX = width / 2;
  const centerY = height / 2;

  // Deep arcade canvas background with subtle center radial glow
  const bgGradient = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, width * 0.65);
  bgGradient.addColorStop(0, "#13203d");
  bgGradient.addColorStop(0.6, "#0b1224");
  bgGradient.addColorStop(1, "#070b17");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  // Subtle concentric arena guide rings
  ctx.save();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
  ctx.lineWidth = 1.5;
  for (const radius of [70, 140, 210]) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Inner screen frame accent
  ctx.strokeStyle = "rgba(56, 189, 248, 0.2)";
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, width - 32, height - 32);

  // Centered screen title and status text
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 32px system-ui, -apple-system, sans-serif";
  ctx.fillText("SHIELD CIRCLE", centerX, centerY - 18);

  ctx.fillStyle = "#38bdf8";
  ctx.font = "500 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("GAME SCREEN READY", centerX, centerY + 18);
}

document.addEventListener("DOMContentLoaded", init);
