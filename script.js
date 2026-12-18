"use strict";

/**
 * Shield Circle — Canvas Initialization & Futuristic Arcade Background
 */

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const CORE_RADIUS = 28;
const CORE_PULSE_MIN_SCALE = 0.9;
const CORE_PULSE_MAX_SCALE = 1.0;
const CORE_PULSE_SPEED = 2.6; // radians per second
const SHIELD_RADIUS = 85;
const SHIELD_ARC_SPAN = Math.PI * 0.55; // ~99 degrees protective arc
const SHIELD_THICKNESS = 10;
const SHIELD_ROTATION_SPEED = 4.6; // radians per second for snappy arcade control
const MAX_DELTA_SECONDS = 0.05; // Clamp frame delta to prevent jump after tab switch
const PROJECTILE_RADIUS = 7;
const PROJECTILE_MIN_SPEED = 145; // pixels per second
const PROJECTILE_MAX_SPEED = 195; // pixels per second
const PROJECTILE_SPAWN_INTERVAL = 1.15; // seconds between spawns
const PROJECTILE_INITIAL_DELAY = 0.35; // quick first spawn after start
const PROJECTILE_SPAWN_SECTORS = 8; // evenly covers 360 degrees around the core
const MAX_PROJECTILES = 30;

/**
 * Deterministic ambient nodes (normalized 0..1 coordinates) so the background
 * remains visually consistent on every frame without random flicker.
 */
const AMBIENT_NODES = [
  { x: 0.11, y: 0.16, radius: 1.6, color: "#38bdf8", alpha: 0.45 },
  { x: 0.24, y: 0.11, radius: 1.2, color: "#818cf8", alpha: 0.35 },
  { x: 0.87, y: 0.15, radius: 1.8, color: "#38bdf8", alpha: 0.5 },
  { x: 0.76, y: 0.21, radius: 1.1, color: "#818cf8", alpha: 0.3 },
  { x: 0.14, y: 0.84, radius: 1.7, color: "#818cf8", alpha: 0.42 },
  { x: 0.27, y: 0.9, radius: 1.2, color: "#38bdf8", alpha: 0.35 },
  { x: 0.88, y: 0.83, radius: 1.6, color: "#38bdf8", alpha: 0.45 },
  { x: 0.73, y: 0.89, radius: 1.3, color: "#818cf8", alpha: 0.32 },
  { x: 0.08, y: 0.52, radius: 1.3, color: "#38bdf8", alpha: 0.3 },
  { x: 0.92, y: 0.48, radius: 1.4, color: "#38bdf8", alpha: 0.34 }
];

let canvas = null;
let ctx = null;
let backgroundCanvas = null;
let animationFrameId = null;
let lastFrameTimestamp = null;
let controlsOverlay = null;
let controlsToggleBtn = null;
let startControlsBtn = null;
let isControlsVisible = true;

const shield = {
  radius: SHIELD_RADIUS,
  angle: -Math.PI / 2, // Centered above the core by default
  arcSpan: SHIELD_ARC_SPAN,
  thickness: SHIELD_THICKNESS,
  rotationSpeed: SHIELD_ROTATION_SPEED
};

/**
 * Tracks individual pressed keys per direction so releasing one key (e.g. A)
 * does not cancel another key for the same direction (e.g. ArrowLeft), and
 * stores preferredDirection so simultaneous left+right presses resolve cleanly
 * in favor of the most recently pressed direction.
 */
const inputState = {
  leftKeys: new Set(),
  rightKeys: new Set(),
  preferredDirection: 0
};

const projectiles = [];
let projectileSpawnTimer = PROJECTILE_INITIAL_DELAY;
let lastSpawnSector = -1;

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
 * Draws the deep dark futuristic gradient backdrop and outer vignette.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 */
function drawBaseBackdrop(context, width, height) {
  const centerX = width / 2;
  const centerY = height / 2;

  const bgGradient = context.createRadialGradient(
    centerX,
    centerY,
    24,
    centerX,
    centerY,
    width * 0.72
  );
  bgGradient.addColorStop(0, "#101e3b");
  bgGradient.addColorStop(0.55, "#081022");
  bgGradient.addColorStop(1, "#040711");

  context.fillStyle = bgGradient;
  context.fillRect(0, 0, width, height);

  // Soft cyan/indigo core ambient glow centered in the arena
  const coreAura = context.createRadialGradient(
    centerX,
    centerY,
    10,
    centerX,
    centerY,
    240
  );
  coreAura.addColorStop(0, "rgba(56, 189, 248, 0.11)");
  coreAura.addColorStop(0.55, "rgba(129, 140, 248, 0.04)");
  coreAura.addColorStop(1, "rgba(4, 7, 17, 0)");

  context.fillStyle = coreAura;
  context.fillRect(0, 0, width, height);
}

/**
 * Draws a centered, low-contrast futuristic grid with minor and major lines.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 */
function drawFuturisticGrid(context, width, height) {
  const centerX = width / 2;
  const centerY = height / 2;
  const minorStep = 40;
  const majorEvery = 4;

  context.save();
  context.lineWidth = 1;

  // Draw vertical grid lines symmetric around centerX
  for (let offset = 0, index = 0; offset <= centerX; offset += minorStep, index += 1) {
    const isMajor = index % majorEvery === 0;
    context.strokeStyle = isMajor
      ? "rgba(56, 189, 248, 0.085)"
      : "rgba(56, 189, 248, 0.035)";

    const positions = offset === 0 ? [centerX] : [centerX - offset, centerX + offset];
    for (const x of positions) {
      context.beginPath();
      context.moveTo(x + 0.5, 0);
      context.lineTo(x + 0.5, height);
      context.stroke();
    }
  }

  // Draw horizontal grid lines symmetric around centerY
  for (let offset = 0, index = 0; offset <= centerY; offset += minorStep, index += 1) {
    const isMajor = index % majorEvery === 0;
    context.strokeStyle = isMajor
      ? "rgba(56, 189, 248, 0.085)"
      : "rgba(56, 189, 248, 0.035)";

    const positions = offset === 0 ? [centerY] : [centerY - offset, centerY + offset];
    for (const y of positions) {
      context.beginPath();
      context.moveTo(0, y + 0.5);
      context.lineTo(width, y + 0.5);
      context.stroke();
    }
  }

  // Subtle glowing intersection markers on major grid crossings
  const majorStep = minorStep * majorEvery;
  context.fillStyle = "rgba(56, 189, 248, 0.22)";
  for (let dx = -majorStep * 2; dx <= majorStep * 2; dx += majorStep) {
    for (let dy = -majorStep; dy <= majorStep; dy += majorStep) {
      context.beginPath();
      context.arc(centerX + dx, centerY + dy, 1.5, 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();
}

/**
 * Draws subtle concentric radar rings and cardinal tick marks around the arena center.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 */
function drawArenaRings(context, width, height) {
  const centerX = width / 2;
  const centerY = height / 2;

  context.save();

  // Concentric orbital guide rings
  const rings = [
    { radius: 85, color: "rgba(56, 189, 248, 0.16)", lineWidth: 1.5, dashed: false },
    { radius: 170, color: "rgba(129, 140, 248, 0.12)", lineWidth: 1.25, dashed: true },
    { radius: 255, color: "rgba(56, 189, 248, 0.14)", lineWidth: 1.5, dashed: false }
  ];

  for (const ring of rings) {
    context.beginPath();
    context.setLineDash(ring.dashed ? [6, 8] : []);
    context.strokeStyle = ring.color;
    context.lineWidth = ring.lineWidth;
    context.arc(centerX, centerY, ring.radius, 0, Math.PI * 2);
    context.stroke();
  }

  // Faint glowing accent arc on the outer ring for futuristic HUD polish
  context.setLineDash([]);
  context.shadowColor = "rgba(56, 189, 248, 0.6)";
  context.shadowBlur = 10;
  context.strokeStyle = "rgba(56, 189, 248, 0.3)";
  context.lineWidth = 2;
  for (const startAngle of [-Math.PI * 0.62, Math.PI * 0.38]) {
    context.beginPath();
    context.arc(centerX, centerY, 255, startAngle, startAngle + Math.PI * 0.24);
    context.stroke();
  }

  // Subtle cardinal tick marks around outer ring
  context.shadowBlur = 0;
  context.strokeStyle = "rgba(56, 189, 248, 0.24)";
  context.lineWidth = 1.5;
  for (let i = 0; i < 4; i += 1) {
    const angle = (i * Math.PI) / 2;
    const innerR = 247;
    const outerR = 263;
    context.beginPath();
    context.moveTo(centerX + Math.cos(angle) * innerR, centerY + Math.sin(angle) * innerR);
    context.lineTo(centerX + Math.cos(angle) * outerR, centerY + Math.sin(angle) * outerR);
    context.stroke();
  }

  context.restore();
}

/**
 * Draws decorative glowing corner brackets framing the arena perimeter.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 */
function drawCornerBrackets(context, width, height) {
  const inset = 18;
  const arm = 26;

  context.save();

  // Subtle continuous perimeter line
  context.strokeStyle = "rgba(56, 189, 248, 0.12)";
  context.lineWidth = 1;
  context.strokeRect(inset, inset, width - inset * 2, height - inset * 2);

  // Glowing corner brackets
  context.strokeStyle = "rgba(56, 189, 248, 0.68)";
  context.lineWidth = 2;
  context.shadowColor = "rgba(56, 189, 248, 0.85)";
  context.shadowBlur = 10;

  const corners = [
    { x: inset, y: inset, dx: 1, dy: 1 },
    { x: width - inset, y: inset, dx: -1, dy: 1 },
    { x: inset, y: height - inset, dx: 1, dy: -1 },
    { x: width - inset, y: height - inset, dx: -1, dy: -1 }
  ];

  for (const corner of corners) {
    context.beginPath();
    context.moveTo(corner.x + corner.dx * arm, corner.y);
    context.lineTo(corner.x, corner.y);
    context.lineTo(corner.x, corner.y + corner.dy * arm);
    context.stroke();
  }

  context.restore();
}

/**
 * Draws subtle fixed glowing ambient nodes in the background perimeter.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 */
function drawAmbientNodes(context, width, height) {
  context.save();
  for (const node of AMBIENT_NODES) {
    const x = node.x * width;
    const y = node.y * height;

    context.globalAlpha = node.alpha;
    context.fillStyle = node.color;
    context.shadowColor = node.color;
    context.shadowBlur = 10;
    context.beginPath();
    context.arc(x, y, node.radius, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
}

/**
 * Draws the complete, consistent dark futuristic arcade background.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 */
function drawBackground(context, width, height) {
  context.save();
  drawBaseBackdrop(context, width, height);
  drawFuturisticGrid(context, width, height);
  drawAmbientNodes(context, width, height);
  drawArenaRings(context, width, height);
  drawCornerBrackets(context, width, height);
  context.restore();
}

/**
 * Pre-renders the static futuristic background to an offscreen canvas once
 * so per-frame animation remains lightweight and maintains 60fps performance.
 * @param {number} width
 * @param {number} height
 * @returns {HTMLCanvasElement | null}
 */
function createBackgroundBuffer(width, height) {
  const buffer = document.createElement("canvas");
  buffer.width = width;
  buffer.height = height;

  const bufferCtx = buffer.getContext("2d");
  if (!bufferCtx) {
    return null;
  }

  drawBackground(bufferCtx, width, height);
  return buffer;
}

/**
 * Draws the glowing circular central core fixed at the exact center of the canvas.
 * Smoothly pulses within bounded size limits using the frame timestamp.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 * @param {number} [timestamp=0]
 */
function drawCentralCore(context, width, height, timestamp = 0) {
  const centerX = width / 2;
  const centerY = height / 2;

  // Smooth normalized pulse wave in [0, 1]
  const pulse = 0.5 + 0.5 * Math.sin((timestamp * 0.001) * CORE_PULSE_SPEED);
  const scale =
    CORE_PULSE_MIN_SCALE + (CORE_PULSE_MAX_SCALE - CORE_PULSE_MIN_SCALE) * pulse;
  const radius = CORE_RADIUS * scale;

  context.save();

  // Outer energy halo gradient bounded around the fixed center
  const haloRadius = CORE_RADIUS * (2.15 + 0.35 * pulse);
  const haloGradient = context.createRadialGradient(
    centerX,
    centerY,
    radius * 0.4,
    centerX,
    centerY,
    haloRadius
  );
  haloGradient.addColorStop(0, `rgba(56, 189, 248, ${(0.34 + 0.14 * pulse).toFixed(3)})`);
  haloGradient.addColorStop(0.5, `rgba(56, 189, 248, ${(0.1 + 0.07 * pulse).toFixed(3)})`);
  haloGradient.addColorStop(1, "rgba(56, 189, 248, 0)");

  context.fillStyle = haloGradient;
  context.beginPath();
  context.arc(centerX, centerY, haloRadius, 0, Math.PI * 2);
  context.fill();

  // Main glowing circular core body
  const coreGradient = context.createRadialGradient(
    centerX - radius * 0.2,
    centerY - radius * 0.2,
    radius * 0.1,
    centerX,
    centerY,
    radius
  );
  coreGradient.addColorStop(0, "#f0f9ff");
  coreGradient.addColorStop(0.45, "#38bdf8");
  coreGradient.addColorStop(1, "#0369a1");

  context.shadowColor = "#38bdf8";
  context.shadowBlur = 16 + 12 * pulse;
  context.fillStyle = coreGradient;
  context.beginPath();
  context.arc(centerX, centerY, radius, 0, Math.PI * 2);
  context.fill();

  // Crisp outer rim
  context.shadowBlur = 8 + 6 * pulse;
  context.strokeStyle = `rgba(224, 242, 254, ${(0.8 + 0.15 * pulse).toFixed(3)})`;
  context.lineWidth = 2;
  context.stroke();

  // Subtle inner energy ring
  context.shadowBlur = 0;
  context.strokeStyle = `rgba(255, 255, 255, ${(0.35 + 0.25 * pulse).toFixed(3)})`;
  context.lineWidth = 1.25;
  context.beginPath();
  context.arc(centerX, centerY, radius * (0.5 + 0.08 * pulse), 0, Math.PI * 2);
  context.stroke();

  context.restore();
}

/**
 * Draws the curved neon protective shield arc positioned around the central core.
 * Rendered as an open defensive energy barrier rather than a ball or full circle.
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 */
function drawShield(context, width, height) {
  const centerX = width / 2;
  const centerY = height / 2;
  const halfSpan = shield.arcSpan / 2;
  const startAngle = shield.angle - halfSpan;
  const endAngle = shield.angle + halfSpan;

  context.save();
  context.lineCap = "round";

  // Soft outer neon halo around the protective arc
  context.shadowColor = "#00f5d4";
  context.shadowBlur = 22;
  context.strokeStyle = "rgba(0, 245, 212, 0.28)";
  context.lineWidth = shield.thickness + 8;
  context.beginPath();
  context.arc(centerX, centerY, shield.radius, startAngle, endAngle);
  context.stroke();

  // Main neon arcade shield barrier arc
  context.shadowColor = "#00f5d4";
  context.shadowBlur = 14;
  context.strokeStyle = "#00f5d4";
  context.lineWidth = shield.thickness;
  context.beginPath();
  context.arc(centerX, centerY, shield.radius, startAngle, endAngle);
  context.stroke();

  // Bright inner plasma spine for crisp arcade contrast
  context.shadowBlur = 6;
  context.shadowColor = "#ccfbf1";
  context.strokeStyle = "#ecfeff";
  context.lineWidth = 3;
  context.beginPath();
  context.arc(centerX, centerY, shield.radius, startAngle, endAngle);
  context.stroke();

  // Subtle inner reflector arc reinforcing the curved barrier shape
  const innerInset = 0.08;
  context.shadowBlur = 0;
  context.strokeStyle = "rgba(153, 246, 228, 0.55)";
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(
    centerX,
    centerY,
    shield.radius - shield.thickness * 0.8,
    startAngle + innerInset,
    endAngle - innerInset
  );
  context.stroke();

  // Emitter end-cap ticks at both ends of the arc
  context.lineCap = "butt";
  context.strokeStyle = "#ccfbf1";
  context.lineWidth = 2;
  for (const capAngle of [startAngle, endAngle]) {
    const innerR = shield.radius - shield.thickness * 0.75;
    const outerR = shield.radius + shield.thickness * 0.65;
    context.beginPath();
    context.moveTo(
      centerX + Math.cos(capAngle) * innerR,
      centerY + Math.sin(capAngle) * innerR
    );
    context.lineTo(
      centerX + Math.cos(capAngle) * outerR,
      centerY + Math.sin(capAngle) * outerR
    );
    context.stroke();
  }

  context.restore();
}

/**
 * Draws all active projectiles as simple glowing neon orbs moving toward the core.
 * @param {CanvasRenderingContext2D} context
 */
function drawProjectiles(context) {
  if (projectiles.length === 0) {
    return;
  }

  context.save();
  context.shadowColor = "#ff4d8d";
  context.shadowBlur = 14;

  for (const projectile of projectiles) {
    // Outer neon orb
    context.fillStyle = "#ff4d8d";
    context.beginPath();
    context.arc(projectile.x, projectile.y, projectile.radius, 0, Math.PI * 2);
    context.fill();

    // Bright inner core dot for crisp arcade contrast
    context.fillStyle = "#fff1f2";
    context.beginPath();
    context.arc(projectile.x, projectile.y, projectile.radius * 0.45, 0, Math.PI * 2);
    context.fill();
  }

  context.restore();
}

/**
 * Reusable main drawing function for rendering a game frame.
 * Safe to call repeatedly across frames without leaking canvas state.
 * @param {CanvasRenderingContext2D | null} [context=ctx]
 * @param {number} [width=CANVAS_WIDTH]
 * @param {number} [height=CANVAS_HEIGHT]
 * @param {number} [timestamp=0]
 */
function drawGame(
  context = ctx,
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT,
  timestamp = 0
) {
  if (!context) {
    return;
  }

  context.save();
  clearCanvas(context, width, height);

  if (backgroundCanvas) {
    context.drawImage(backgroundCanvas, 0, 0);
  } else {
    drawBackground(context, width, height);
  }

  drawCentralCore(context, width, height, timestamp);
  drawProjectiles(context);
  drawShield(context, width, height);
  context.restore();
}

/**
 * Shows or hides the beginner control instruction overlay.
 * Resets active movement inputs when opening so no rotation sticks.
 * @param {boolean} visible
 */
function setControlsOverlayVisible(visible) {
  isControlsVisible = visible;

  if (controlsOverlay) {
    controlsOverlay.hidden = !visible;
  }
  if (controlsToggleBtn) {
    controlsToggleBtn.setAttribute("aria-expanded", String(visible));
  }
  if (visible) {
    resetControls();
  }
}

/**
 * Maps a KeyboardEvent to its canonical rotation token and direction, ignoring modifiers
 * only when requested (e.g. on keydown).
 * @param {KeyboardEvent} event
 * @param {boolean} ignoreModified
 * @returns {{ direction: -1 | 1, token: string } | null}
 */
function getRotationInput(event, ignoreModified = true) {
  if (ignoreModified && (event.ctrlKey || event.altKey || event.metaKey)) {
    return null;
  }

  const key = event.key.toLowerCase();
  if (event.code === "ArrowLeft" || key === "arrowleft") {
    return { direction: -1, token: "ArrowLeft" };
  }
  if (event.code === "KeyA" || key === "a") {
    return { direction: -1, token: "KeyA" };
  }
  if (event.code === "ArrowRight" || key === "arrowright") {
    return { direction: 1, token: "ArrowRight" };
  }
  if (event.code === "KeyD" || key === "d") {
    return { direction: 1, token: "KeyD" };
  }
  return null;
}

/**
 * Resolves the active rotation direction (-1, 0, or 1) without conflicting input jitter.
 * @returns {-1 | 0 | 1}
 */
function getActiveDirection() {
  const hasLeft = inputState.leftKeys.size > 0;
  const hasRight = inputState.rightKeys.size > 0;

  if (hasLeft && hasRight) {
    return inputState.preferredDirection !== 0 ? inputState.preferredDirection : 0;
  }
  if (hasLeft) {
    return -1;
  }
  if (hasRight) {
    return 1;
  }
  return 0;
}

/**
 * Clears all active directional inputs (e.g., on blur, tab switch, or help screen).
 */
function resetControls() {
  inputState.leftKeys.clear();
  inputState.rightKeys.clear();
  inputState.preferredDirection = 0;
}

/**
 * Handles keydown events for immediate, conflict-free shield rotation and overlay shortcuts.
 * @param {KeyboardEvent} event
 */
function handleKeyDown(event) {
  if (event.ctrlKey || event.altKey || event.metaKey) {
    return;
  }

  const key = event.key.toLowerCase();

  // Toggle help overlay with H or ?
  if (event.code === "KeyH" || key === "h" || key === "?") {
    if (!event.repeat) {
      setControlsOverlayVisible(!isControlsVisible);
    }
    return;
  }

  // Dismiss instruction overlay with Space or Enter
  if (isControlsVisible && (event.code === "Space" || event.code === "Enter" || key === " ")) {
    event.preventDefault();
    setControlsOverlayVisible(false);
    return;
  }

  const rotation = getRotationInput(event);
  if (!rotation) {
    return;
  }

  if (event.code === "ArrowLeft" || event.code === "ArrowRight") {
    event.preventDefault();
  }

  // Pressing a rotation key while on the instruction screen starts play immediately
  if (isControlsVisible) {
    setControlsOverlayVisible(false);
  }

  if (rotation.direction === -1) {
    inputState.leftKeys.add(rotation.token);
  } else {
    inputState.rightKeys.add(rotation.token);
  }
  inputState.preferredDirection = rotation.direction;
}

/**
 * Handles keyup events cleanly without cancelling another held key for the same direction.
 * @param {KeyboardEvent} event
 */
function handleKeyUp(event) {
  const rotation = getRotationInput(event, false);
  if (!rotation) {
    return;
  }

  if (rotation.direction === -1) {
    inputState.leftKeys.delete(rotation.token);
  } else {
    inputState.rightKeys.delete(rotation.token);
  }

  if (inputState.leftKeys.size > 0 && inputState.rightKeys.size === 0) {
    inputState.preferredDirection = -1;
  } else if (inputState.rightKeys.size > 0 && inputState.leftKeys.size === 0) {
    inputState.preferredDirection = 1;
  } else if (inputState.leftKeys.size === 0 && inputState.rightKeys.size === 0) {
    inputState.preferredDirection = 0;
  }
}

/**
 * Clears active inputs and resets frame timing when the page becomes hidden.
 */
function handleVisibilityChange() {
  if (document.visibilityState === "hidden") {
    resetControls();
    lastFrameTimestamp = null;
  }
}

/**
 * Registers keyboard, focus, and instruction overlay listeners.
 */
function initControls() {
  controlsOverlay = document.getElementById("controls-overlay");
  controlsToggleBtn = document.getElementById("controls-toggle-btn");
  startControlsBtn = document.getElementById("start-controls-btn");

  if (startControlsBtn) {
    startControlsBtn.addEventListener("click", () => {
      setControlsOverlayVisible(false);
      startControlsBtn.blur();
    });
  }

  if (controlsToggleBtn) {
    controlsToggleBtn.addEventListener("click", () => {
      setControlsOverlayVisible(!isControlsVisible);
      controlsToggleBtn.blur();
    });
  }

  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  window.addEventListener("blur", resetControls);
  document.addEventListener("visibilitychange", handleVisibilityChange);
}

/**
 * Normalizes an angle in radians to the [0, 2 * Math.PI) range.
 * @param {number} angle
 * @returns {number}
 */
function normalizeAngle(angle) {
  const twoPi = Math.PI * 2;
  return ((angle % twoPi) + twoPi) % twoPi;
}

/**
 * Updates the shield's orbital angle along its fixed circular path around the core
 * based on active left/right keyboard input.
 * @param {number} deltaSeconds
 */
function updateShield(deltaSeconds) {
  // Strictly lock shield onto its intended circular path around the core
  shield.radius = SHIELD_RADIUS;

  if (isControlsVisible) {
    return;
  }

  const direction = getActiveDirection();
  if (direction === 0) {
    return;
  }

  shield.angle = normalizeAngle(
    shield.angle + direction * shield.rotationSpeed * deltaSeconds
  );
}

/**
 * Picks a spawn angle distributed across 360-degree radial sectors while
 * avoiding repeating the exact same sector back-to-back.
 * @returns {number} Angle in radians in [0, 2 * Math.PI).
 */
function pickSpawnAngle() {
  let sector = Math.floor(Math.random() * PROJECTILE_SPAWN_SECTORS);
  if (sector === lastSpawnSector) {
    const offset = 1 + Math.floor(Math.random() * (PROJECTILE_SPAWN_SECTORS - 1));
    sector = (sector + offset) % PROJECTILE_SPAWN_SECTORS;
  }
  lastSpawnSector = sector;

  const sectorSize = (Math.PI * 2) / PROJECTILE_SPAWN_SECTORS;
  return sector * sectorSize + Math.random() * sectorSize;
}

/**
 * Spawns a single projectile outside the canvas perimeter aimed directly at the central core.
 * @param {number} [angle] Optional spawn angle in radians around the core.
 */
function spawnProjectile(angle = pickSpawnAngle()) {
  if (projectiles.length >= MAX_PROJECTILES) {
    return;
  }

  const centerX = CANVAS_WIDTH / 2;
  const centerY = CANVAS_HEIGHT / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  // Distance along the ray to clear the canvas edges (outside the central play area)
  const distToVerticalEdge = Math.abs(cos) > 1e-6 ? centerX / Math.abs(cos) : Infinity;
  const distToHorizontalEdge = Math.abs(sin) > 1e-6 ? centerY / Math.abs(sin) : Infinity;
  const spawnDistance =
    Math.min(distToVerticalEdge, distToHorizontalEdge) + PROJECTILE_RADIUS + 12;

  const speed =
    PROJECTILE_MIN_SPEED +
    Math.random() * (PROJECTILE_MAX_SPEED - PROJECTILE_MIN_SPEED);

  projectiles.push({
    x: centerX + cos * spawnDistance,
    y: centerY + sin * spawnDistance,
    vx: -cos * speed,
    vy: -sin * speed,
    radius: PROJECTILE_RADIUS,
    speed
  });
}

/**
 * Spawns and moves active projectiles smoothly toward the central core.
 * Removes projectiles once they reach the core boundary.
 * @param {number} deltaSeconds
 */
function updateProjectiles(deltaSeconds) {
  if (isControlsVisible) {
    return;
  }

  projectileSpawnTimer -= deltaSeconds;
  if (projectileSpawnTimer <= 0) {
    spawnProjectile();
    projectileSpawnTimer += PROJECTILE_SPAWN_INTERVAL;
    if (projectileSpawnTimer < 0) {
      projectileSpawnTimer = PROJECTILE_SPAWN_INTERVAL;
    }
  }

  const centerX = CANVAS_WIDTH / 2;
  const centerY = CANVAS_HEIGHT / 2;

  for (let i = projectiles.length - 1; i >= 0; i -= 1) {
    const projectile = projectiles[i];
    projectile.x += projectile.vx * deltaSeconds;
    projectile.y += projectile.vy * deltaSeconds;

    const dx = centerX - projectile.x;
    const dy = centerY - projectile.y;
    const hitRadius = CORE_RADIUS + projectile.radius;

    if (dx * dx + dy * dy <= hitRadius * hitRadius) {
      projectiles.splice(i, 1);
    }
  }
}

/**
 * Updates dynamic game state for the current frame.
 * @param {number} deltaSeconds
 */
function updateGame(deltaSeconds) {
  updateShield(deltaSeconds);
  updateProjectiles(deltaSeconds);
}

/**
 * Animation loop driven by requestAnimationFrame.
 * Computes clamped frame-rate-independent delta time for smooth rotation.
 * @param {number} timestamp
 */
function animate(timestamp) {
  if (lastFrameTimestamp === null) {
    lastFrameTimestamp = timestamp;
  }

  const deltaSeconds = Math.min(
    Math.max((timestamp - lastFrameTimestamp) * 0.001, 0),
    MAX_DELTA_SECONDS
  );
  lastFrameTimestamp = timestamp;

  updateGame(deltaSeconds);
  drawGame(ctx, CANVAS_WIDTH, CANVAS_HEIGHT, timestamp);
  animationFrameId = window.requestAnimationFrame(animate);
}

/**
 * Starts the animation loop once without duplicating active frame requests.
 */
function startAnimation() {
  if (animationFrameId !== null) {
    return;
  }
  lastFrameTimestamp = null;
  animationFrameId = window.requestAnimationFrame(animate);
}

/**
 * Bootstraps the canvas, caches the background, and starts the animation loop.
 */
function init() {
  const initialized = initCanvas("game-canvas", CANVAS_WIDTH, CANVAS_HEIGHT);
  if (!initialized) {
    return;
  }

  canvas = initialized.canvas;
  ctx = initialized.ctx;
  backgroundCanvas = createBackgroundBuffer(canvas.width, canvas.height);

  initControls();
  drawGame(ctx, canvas.width, canvas.height, 0);
  startAnimation();
}

document.addEventListener("DOMContentLoaded", init);
