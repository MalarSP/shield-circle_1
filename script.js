"use strict";

/**
 * Shield Circle — Project Bootstrap
 * Gameplay mechanics are intentionally not implemented yet.
 */

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;

/**
 * Initializes the canvas context and renders a placeholder setup screen.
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

  renderPlaceholder(ctx, canvas.width, canvas.height);
}

/**
 * Renders a minimal confirmation frame to verify Canvas and script initialization.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 */
function renderPlaceholder(ctx, width, height) {
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#f8fafc";
  ctx.font = "600 28px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Shield Circle", width / 2, height / 2 - 16);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "400 15px system-ui, -apple-system, sans-serif";
  ctx.fillText("Project initialized — ready for gameplay implementation", width / 2, height / 2 + 18);
}

document.addEventListener("DOMContentLoaded", init);
