(() => {
  const GRID_SIZE = 4;
  const MAX_AETHER = 10;
  const HAZARD_INTERVAL = 4;

  const ELEMENTS = [
    { id: "fire", symbol: "🔥", name: "Fire" },
    { id: "water", symbol: "💧", name: "Water" },
    { id: "wind", symbol: "🌪️", name: "Wind" },
    { id: "earth", symbol: "🌿", name: "Earth" }
  ];

  const HAZARDS = ["Kraken Tentacle", "Maelstrom", "Ghost Galleon", "Abyssal Reef"];

  const GAME_STATES = {
    MENU: "menu",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETE: "level_complete",
    GAME_OVER: "game_over"
  };

  let gameState = GAME_STATES.MENU;
  let level = 1;
  let levelTarget = 300;
  let grid = [];
  let hull = 100;
  let aether = 0;
  let score = 0;
  let turnsUntilHazard = HAZARD_INTERVAL;
  let currentElement = null;
  let nextElement = null;
  let animTime = 0;
  let lastTimestamp = 0;
  let loopStarted = false;

  const player = {
    x: 84,
    y: 444, // Standing on lower wooden deck floor (480 - 36)
    width: 24,
    height: 36,
    speed: 170,
    vy: 0,
    gravity: 900,
    jumpForce: -420,
    onGround: true,
    facing: 1
  };

  const PLATFORMS = [
    { x: 34, y: 444, width: 412 },  // Lower wooden deck floor
    { x: 34, y: 340, width: 104 },  // Elevated left platform
    { x: 312, y: 300, width: 134 }, // Elevated right quarterdeck
    { x: 110, y: 128, width: 260 }  // Suspended wooden walkway
  ];

  const keys = {
    left: false,
    right: false,
    jump: false
  };

  // Concentric rotating puzzle rings around the central Alembic chamber
  // Positions: 0 = Top (target), 1 = Right, 2 = Bottom, 3 = Left
  const puzzleRings = [
    { radius: 44, position: 1, target: 0 },
    { radius: 56, position: 2, target: 0 },
    { radius: 68, position: 3, target: 0 }
  ];
  let activeRingIndex = 0;
  let ringFeedback = { type: null, timer: 0 };

  // Atmospheric particles for sunken ship environment
  const bubbles = Array.from({ length: 18 }, () => ({
    x: Math.random() * 480,
    y: Math.random() * 480,
    r: 1.5 + Math.random() * 3.5,
    speed: 18 + Math.random() * 28,
    wobble: Math.random() * Math.PI * 2
  }));

  const motes = Array.from({ length: 24 }, () => ({
    x: Math.random() * 480,
    y: Math.random() * 480,
    r: 1 + Math.random() * 1.5,
    vx: (Math.random() - 0.5) * 10,
    vy: (Math.random() - 0.5) * 8,
    alpha: 0.2 + Math.random() * 0.45
  }));

  // Vapor fractions & pathways (0: Left Pipe, 1: Right Pipe, 2: Top Condenser)
  const VAPOR_FRACTIONS = [
    { name: "Aether Mist", color: "#4fd1c5", targetPipe: 0, pipeLabel: "Left Pipe" },
    { name: "Solar Essence", color: "#e2b758", targetPipe: 1, pipeLabel: "Right Pipe" },
    { name: "Steam Condense", color: "#a0ebf5", targetPipe: 2, pipeLabel: "Top Pipe" }
  ];
  let currentVapor = VAPOR_FRACTIONS[0];
  let selectedPipe = 0;
  let condensedLiquid = { left: 25, right: 25 };

  // Vapor particles traveling through the 3 alembic pipes (0: left, 1: right, 2: top)
  const vaporParticles = Array.from({ length: 9 }, (_, i) => ({
    pipe: i % 3,
    t: (i / 9),
    speed: 0.35 + (i % 3) * 0.08,
    r: 3 + (i % 2)
  }));

  // DOM Elements
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = 480;
  canvas.height = 480;

  const gridEl = document.getElementById("grid");
  const hullValueEl = document.getElementById("hull-value");
  const hullBarEl = document.getElementById("hull-bar");
  const aetherValueEl = document.getElementById("aether-value");
  const aetherBarEl = document.getElementById("aether-bar");
  const scoreValueEl = document.getElementById("score-value");
  const hazardValueEl = document.getElementById("hazard-value");
  const currentEssenceEl = document.getElementById("current-essence");
  const nextEssenceEl = document.getElementById("next-essence");
  const statusMsgEl = document.getElementById("status-msg");
  const cannonBtn = document.getElementById("cannon-btn");
  const repairBtn = document.getElementById("repair-btn");

  const pauseBtn = document.getElementById("pause-btn");
  const menuModal = document.getElementById("menu-modal");
  const pauseModal = document.getElementById("pause-modal");
  const levelCompleteModal = document.getElementById("levelcomplete-modal");
  const levelCompleteMsgEl = document.getElementById("levelcomplete-msg");
  const helpModal = document.getElementById("help-modal");
  const gameoverModal = document.getElementById("gameover-modal");
  const gameoverReasonEl = document.getElementById("gameover-reason");
  const finalScoreEl = document.getElementById("final-score-value");

  function randomElement() {
    return ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
  }

  function setGameState(newState) {
    gameState = newState;
    menuModal.classList.toggle("hidden", newState !== GAME_STATES.MENU);
    pauseModal.classList.toggle("hidden", newState !== GAME_STATES.PAUSED);
    levelCompleteModal.classList.toggle("hidden", newState !== GAME_STATES.LEVEL_COMPLETE);
    gameoverModal.classList.toggle("hidden", newState !== GAME_STATES.GAME_OVER);
    pauseBtn.disabled = newState !== GAME_STATES.PLAYING;
    renderHUD();
  }

  function initGame(startPlaying = true) {
    level = 1;
    levelTarget = 300;
    grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
    hull = 100;
    aether = 0;
    score = 0;
    turnsUntilHazard = HAZARD_INTERVAL;
    currentElement = randomElement();
    nextElement = randomElement();
    condensedLiquid = { left: 25, right: 25 };
    ringFeedback = { type: null, timer: 0 };
    player.x = 84;
    player.y = 444;
    player.vy = 0;
    player.onGround = true;

    setGameState(startPlaying ? GAME_STATES.PLAYING : GAME_STATES.MENU);
    setStatus("Click any empty cell to place your current essence.");
    renderAll();

    if (!loopStarted) {
      loopStarted = true;
      lastTimestamp = performance.now();
      requestAnimationFrame(gameLoop);
    }
  }

  function startNextLevel() {
    level += 1;
    levelTarget = level * 300;
    grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
    hull = Math.min(100, hull + 25);
    turnsUntilHazard = HAZARD_INTERVAL;
    setGameState(GAME_STATES.PLAYING);
    setStatus(`Level ${level} started! Reach ${levelTarget} Score.`);
    renderAll();
  }

  function update(deltaTime) {
    if (gameState !== GAME_STATES.PLAYING) return;
    animTime += deltaTime;
    if (ringFeedback.timer > 0) {
      ringFeedback.timer = Math.max(0, ringFeedback.timer - deltaTime);
    }

    // Player horizontal movement
    let moveDir = 0;
    if (keys.left) moveDir -= 1;
    if (keys.right) moveDir += 1;

    if (moveDir !== 0) {
      player.facing = moveDir;
      player.x += moveDir * player.speed * deltaTime;
      const minX = 34 + player.width / 2;
      const maxX = canvas.width - 34 - player.width / 2;
      player.x = Math.max(minX, Math.min(maxX, player.x));
    }

    // Jumping & Gravity
    if (keys.jump && player.onGround) {
      player.vy = player.jumpForce;
      player.onGround = false;
    }

    const prevY = player.y;
    player.vy += player.gravity * deltaTime;
    player.y += player.vy * deltaTime;
    player.onGround = false;

    // Platform landing collision detection
    if (player.vy >= 0) {
      for (const p of PLATFORMS) {
        const withinX =
          player.x + player.width / 2 > p.x &&
          player.x - player.width / 2 < p.x + p.width;
        if (withinX && prevY <= p.y && player.y >= p.y) {
          player.y = p.y;
          player.vy = 0;
          player.onGround = true;
          break;
        }
      }
    }

    for (const b of bubbles) {
      b.y -= b.speed * deltaTime;
      b.x += Math.sin(animTime * 2 + b.wobble) * 10 * deltaTime;
      if (b.y < -10) {
        b.y = canvas.height + 10;
        b.x = Math.random() * canvas.width;
      }
    }

    for (const m of motes) {
      m.x += m.vx * deltaTime;
      m.y += m.vy * deltaTime;
      if (m.x < 0) m.x = canvas.width;
      if (m.x > canvas.width) m.x = 0;
      if (m.y < 0) m.y = canvas.height;
      if (m.y > canvas.height) m.y = 0;
    }

    for (const v of vaporParticles) {
      v.t = (v.t + v.speed * deltaTime) % 1;
    }
  }

  function gameLoop(timestamp) {
    const deltaTime = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    update(deltaTime);
    renderCanvas();

    requestAnimationFrame(gameLoop);
  }

  function setStatus(msg) {
    statusMsgEl.textContent = msg;
  }

  function renderCanvas() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // 1. Deep ocean backdrop
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
    oceanGrad.addColorStop(0, "#0b243d");
    oceanGrad.addColorStop(0.55, "#071628");
    oceanGrad.addColorStop(1, "#030912");
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Volumetric ocean light rays from above
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const sway = Math.sin(animTime * 0.6 + i * 1.4) * 18;
      const rayX = 70 + i * 110 + sway;
      const rayGrad = ctx.createLinearGradient(rayX, 0, rayX + 40, h * 0.85);
      rayGrad.addColorStop(0, "rgba(79, 209, 197, 0.14)");
      rayGrad.addColorStop(1, "rgba(79, 209, 197, 0)");
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(rayX - 24, 0);
      ctx.lineTo(rayX + 24, 0);
      ctx.lineTo(rayX + 95, h * 0.85);
      ctx.lineTo(rayX - 5, h * 0.85);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 3. Sunken pirate ship wooden walls (left & right hull planks)
    const wallWidth = 34;
    const plankColors = ["#2b1a12", "#23150e", "#311e14"];
    const plankHeight = 48;
    for (let y = 0; y < h; y += plankHeight) {
      const idx = Math.floor(y / plankHeight) % plankColors.length;
      ctx.fillStyle = plankColors[idx];
      ctx.fillRect(0, y, wallWidth, plankHeight - 2);
      ctx.fillRect(w - wallWidth, y, wallWidth, plankHeight - 2);

      // Plank seams & brass rivets
      ctx.fillStyle = "#140b07";
      ctx.fillRect(0, y + plankHeight - 2, wallWidth, 2);
      ctx.fillRect(w - wallWidth, y + plankHeight - 2, wallWidth, 2);

      ctx.fillStyle = "#7a5c2e";
      ctx.beginPath();
      ctx.arc(wallWidth - 8, y + 10, 2, 0, Math.PI * 2);
      ctx.arc(w - wallWidth + 8, y + 10, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top wooden deck beam
    ctx.fillStyle = "#1e120c";
    ctx.fillRect(0, 0, w, 16);
    ctx.fillStyle = "#3a2419";
    ctx.fillRect(0, 14, w, 3);

    // 4. Wooden floors, platforms, walkways & elevated structures
    drawWoodenStructures(w, h);

    // 4a. Central Alembic Machinery (pipes, chamber, gears, collection flasks)
    drawCentralMachinery(w, h);

    // 4b. Player sprite (idle)
    drawPlayer();

    // 5. Seafloor sand & swaying kelp silhouettes
    ctx.fillStyle = "#0e1d2b";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.quadraticCurveTo(w * 0.3, h - 22, w * 0.65, h - 10);
    ctx.quadraticCurveTo(w * 0.85, h - 4, w, h - 18);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(42, 110, 92, 0.45)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    for (let k = 0; k < 5; k++) {
      const baseX = 52 + k * 92;
      const sway = Math.sin(animTime * 1.5 + k) * 10;
      ctx.beginPath();
      ctx.moveTo(baseX, h - 8);
      ctx.quadraticCurveTo(baseX + sway, h - 38, baseX + sway * 1.3, h - 68);
      ctx.stroke();
    }

    // 5. Atmospheric bubbles & marine motes
    for (const b of bubbles) {
      ctx.strokeStyle = "rgba(160, 235, 245, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const m of motes) {
      ctx.fillStyle = `rgba(120, 230, 215, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. 4x4 Alembic Grid lines
    const cellSize = w / GRID_SIZE;
    ctx.strokeStyle = "rgba(79, 209, 197, 0.22)";
    ctx.lineWidth = 2;
    for (let i = 1; i < GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cellSize, 0);
      ctx.lineTo(i * cellSize, h);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i * cellSize);
      ctx.lineTo(w, i * cellSize);
      ctx.stroke();
    }
  }

  function drawWoodenStructures(w, h) {
    // Lower wooden deck floor
    const floorY = h - 36;
    ctx.fillStyle = "#332016";
    ctx.fillRect(34, floorY, w - 68, 14);
    ctx.fillStyle = "#472d1f";
    ctx.fillRect(34, floorY, w - 68, 3);

    // Floor plank dividers
    ctx.fillStyle = "#1c100a";
    for (let x = 58; x < w - 34; x += 36) {
      ctx.fillRect(x, floorY, 2, 14);
    }

    // Elevated left platform + support post
    ctx.fillStyle = "#26170f";
    ctx.fillRect(58, h - 132, 10, 96);
    ctx.fillStyle = "#3b2519";
    ctx.fillRect(34, h - 140, 104, 10);
    ctx.fillStyle = "#523424";
    ctx.fillRect(34, h - 140, 104, 2);

    // Elevated right quarterdeck structure + railing
    const deckX = w - 168;
    const deckY = h - 180;
    ctx.fillStyle = "#26170f";
    ctx.fillRect(deckX + 12, deckY + 10, 10, floorY - (deckY + 10));
    ctx.fillRect(w - 54, deckY + 10, 10, floorY - (deckY + 10));
    ctx.fillStyle = "#3b2519";
    ctx.fillRect(deckX, deckY, 134, 12);
    ctx.fillStyle = "#523424";
    ctx.fillRect(deckX, deckY, 134, 2);

    // Quarterdeck railing
    ctx.strokeStyle = "#4d3222";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(deckX + 4, deckY - 14);
    ctx.lineTo(w - 38, deckY - 14);
    for (let rx = deckX + 8; rx <= w - 42; rx += 22) {
      ctx.moveTo(rx, deckY);
      ctx.lineTo(rx, deckY - 14);
    }
    ctx.stroke();

    // Suspended wooden walkway connecting upper levels
    const walkY = 128;
    ctx.fillStyle = "#362217";
    ctx.fillRect(110, walkY, w - 220, 8);
    ctx.strokeStyle = "rgba(122, 92, 46, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(110, walkY);
    ctx.lineTo(130, 16);
    ctx.moveTo(w - 110, walkY);
    ctx.lineTo(w - 130, 16);
    ctx.stroke();
  }

  function drawGear(cx, cy, radius, teeth, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = "#b88a36";
    ctx.strokeStyle = "#6e4e18";
    ctx.lineWidth = 2;

    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? radius : radius - 5;
      const a = (i * Math.PI) / teeth;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#1a120b";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPuzzleRings(cx, cy) {
    // Feedback aura for correct / incorrect ring configurations
    if (ringFeedback.timer > 0) {
      ctx.save();
      ctx.strokeStyle = ringFeedback.type === "correct"
        ? `rgba(72, 187, 120, ${Math.min(1, ringFeedback.timer)})`
        : `rgba(245, 101, 101, ${Math.min(1, ringFeedback.timer)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Target alignment marker at top (-PI/2)
    ctx.fillStyle = "#e2b758";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 76);
    ctx.lineTo(cx - 5, cy - 84);
    ctx.lineTo(cx + 5, cy - 84);
    ctx.closePath();
    ctx.fill();

    puzzleRings.forEach((ring, idx) => {
      const isAligned = ring.position === ring.target;
      const isSelected = idx === activeRingIndex;
      ctx.strokeStyle = isAligned
        ? "rgba(79, 209, 197, 0.85)"
        : isSelected
          ? "rgba(226, 183, 88, 0.85)"
          : "rgba(140, 90, 50, 0.6)";
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Current alignment notch on ring
      const angle = ring.position * (Math.PI / 2) - Math.PI / 2;
      const nx = cx + Math.cos(angle) * ring.radius;
      const ny = cy + Math.sin(angle) * ring.radius;
      ctx.fillStyle = isAligned ? "#4fd1c5" : "#e2b758";
      ctx.beginPath();
      ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function rotatePuzzleRing(ringIdx = activeRingIndex, dir = 1) {
    if (gameState !== GAME_STATES.PLAYING) return;
    const ring = puzzleRings[ringIdx];
    ring.position = (ring.position + dir + 4) % 4;
    activeRingIndex = (ringIdx + 1) % puzzleRings.length;

    const alignedCount = puzzleRings.filter((r) => r.position === r.target).length;
    const allAligned = alignedCount === puzzleRings.length;
    if (allAligned) {
      ringFeedback = { type: "correct", timer: 1.5 };
      const gainedAether = Math.min(MAX_AETHER - aether, 3);
      aether += gainedAether;
      score += 75;
      condenseVapor("left", 50);
      condenseVapor("right", 50);
      setStatus(`✅ Correct alignment! Condensed vapor into liquid (+75 Score, +${gainedAether} Aether)!`);
      // Scramble rings for next alignment
      puzzleRings.forEach((r, i) => {
        r.position = (i + 1 + Math.floor(Math.random() * 2)) % 4;
      });
    } else if (ring.position === ring.target) {
      ringFeedback = { type: "correct", timer: 0.5 };
      setStatus(`✓ Ring ${ringIdx + 1} aligned (${alignedCount}/3 aligned).`);
    } else {
      ringFeedback = { type: "incorrect", timer: 0.8 };
      setStatus(`❌ Ring ${ringIdx + 1} misaligned (${alignedCount}/3 aligned).`);
    }
    renderHUD();
    checkEndConditions();
  }

  function drawCentralMachinery(w, h) {
    const cx = w / 2;
    const cy = h / 2 - 8;

    // Copper & brass pipes connecting chamber to flasks & upper deck
    ctx.save();
    const pipePaths = [
      () => {
        ctx.beginPath();
        ctx.moveTo(cx - 32, cy + 12);
        ctx.lineTo(cx - 72, cy + 12);
        ctx.lineTo(cx - 72, h - 54);
        ctx.stroke();
      },
      () => {
        ctx.beginPath();
        ctx.moveTo(cx + 32, cy + 12);
        ctx.lineTo(cx + 72, cy + 12);
        ctx.lineTo(cx + 72, h - 54);
        ctx.stroke();
      },
      () => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 36);
        ctx.lineTo(cx, 136);
        ctx.stroke();
      }
    ];

    pipePaths.forEach((drawPath, idx) => {
      ctx.strokeStyle = idx === selectedPipe ? currentVapor.color : "#8c5a32";
      ctx.lineWidth = idx === selectedPipe ? 9 : 7;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      drawPath();
    });

    // Pipe brass flanges
    ctx.fillStyle = "#d4a347";
    ctx.fillRect(cx - 78, cy + 8, 12, 8);
    ctx.fillRect(cx + 66, cy + 8, 12, 8);
    ctx.fillRect(cx - 6, cy - 42, 12, 8);

    // Moving vapor particles inside the pipes
    for (const v of vaporParticles) {
      let vx, vy;
      if (v.pipe === 0) {
        // Left pipe: horizontal (0..0.25) then vertical down (0.25..1)
        if (v.t < 0.25) {
          const p = v.t / 0.25;
          vx = cx - 32 - 40 * p;
          vy = cy + 12;
        } else {
          const p = (v.t - 0.25) / 0.75;
          vx = cx - 72;
          vy = cy + 12 + (h - 54 - (cy + 12)) * p;
        }
        ctx.fillStyle = "rgba(79, 209, 197, 0.85)";
      } else if (v.pipe === 1) {
        // Right pipe: horizontal (0..0.25) then vertical down (0.25..1)
        if (v.t < 0.25) {
          const p = v.t / 0.25;
          vx = cx + 32 + 40 * p;
          vy = cy + 12;
        } else {
          const p = (v.t - 0.25) / 0.75;
          vx = cx + 72;
          vy = cy + 12 + (h - 54 - (cy + 12)) * p;
        }
        ctx.fillStyle = "rgba(226, 183, 88, 0.85)";
      } else {
        // Top condenser pipe: vertical up
        vx = cx;
        vy = cy - 36 + (136 - (cy - 36)) * v.t;
        ctx.fillStyle = "rgba(160, 235, 245, 0.8)";
      }
      ctx.beginPath();
      ctx.arc(vx, vy, v.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Interlocking rotating gears
    drawGear(cx - 46, cy - 22, 16, 8, animTime * 1.1);
    drawGear(cx + 46, cy - 22, 14, 7, -animTime * 1.25);

    // Central Alembic Chamber (glass dome + brass base)
    const glowAlpha = 0.25 + 0.15 * Math.sin(animTime * 3);
    ctx.fillStyle = `rgba(79, 209, 197, ${glowAlpha})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#d4a347";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating puzzle rings with alignment positions
    drawPuzzleRings(cx, cy);

    // Chamber brass pedestal
    ctx.fillStyle = "#7a5c2e";
    ctx.fillRect(cx - 26, cy + 30, 52, 10);

    // Collection Flasks (left & right on lower deck) with condensed liquid level
    const flaskPositions = [
      { x: cx - 72, level: condensedLiquid.left, color: "rgba(79, 209, 197, 0.85)" },
      { x: cx + 72, level: condensedLiquid.right, color: "rgba(226, 183, 88, 0.85)" }
    ];
    flaskPositions.forEach((flask) => {
      const fy = h - 46;
      const r = 11;

      ctx.save();
      ctx.beginPath();
      ctx.arc(flask.x, fy, r, 0, Math.PI * 2);
      ctx.clip();

      const fillHeight = (flask.level / 100) * (r * 2);
      ctx.fillStyle = flask.color;
      ctx.fillRect(flask.x - r, fy + r - fillHeight, r * 2, fillHeight);
      ctx.restore();

      ctx.strokeStyle = "#cfd8e3";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(flask.x, fy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Flask neck
      ctx.fillStyle = "#8c5a32";
      ctx.fillRect(flask.x - 4, fy - 16, 8, 6);
    });

    // Interaction prompt when player approaches machinery
    if (gameState === GAME_STATES.PLAYING && isNearMachinery()) {
      ctx.fillStyle = "rgba(9, 17, 30, 0.88)";
      ctx.fillRect(cx - 105, cy - 82, 210, 36);
      ctx.strokeStyle = currentVapor.color;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - 105, cy - 82, 210, 36);

      ctx.fillStyle = currentVapor.color;
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`Direct ${currentVapor.name} → ${currentVapor.pipeLabel}`, cx, cy - 70);
      ctx.fillStyle = "#f4efe6";
      ctx.fillText(`[F] Switch Pipe • [E] Route Vapor`, cx, cy - 55);
    }

    ctx.restore();
  }

  function drawPuzzleRings(cx, cy) {
    // Feedback aura for correct / incorrect ring configurations
    if (ringFeedback.timer > 0) {
      ctx.save();
      ctx.strokeStyle = ringFeedback.type === "correct"
        ? `rgba(72, 187, 120, ${Math.min(1, ringFeedback.timer)})`
        : `rgba(245, 101, 101, ${Math.min(1, ringFeedback.timer)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Target alignment marker at top (-PI/2)
    ctx.fillStyle = "#e2b758";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 76);
    ctx.lineTo(cx - 5, cy - 84);
    ctx.lineTo(cx + 5, cy - 84);
    ctx.closePath();
    ctx.fill();

    puzzleRings.forEach((ring, idx) => {
      const isAligned = ring.position === ring.target;
      const isSelected = idx === activeRingIndex;
      ctx.strokeStyle = isAligned
        ? "rgba(79, 209, 197, 0.85)"
        : isSelected
          ? "rgba(226, 183, 88, 0.85)"
          : "rgba(140, 90, 50, 0.6)";
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Current alignment notch on ring
      const angle = ring.position * (Math.PI / 2) - Math.PI / 2;
      const nx = cx + Math.cos(angle) * ring.radius;
      const ny = cy + Math.sin(angle) * ring.radius;
      ctx.fillStyle = isAligned ? "#4fd1c5" : "#e2b758";
      ctx.beginPath();
      ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function rotatePuzzleRing(ringIdx = activeRingIndex, dir = 1) {
    if (gameState !== GAME_STATES.PLAYING) return;
    const ring = puzzleRings[ringIdx];
    ring.position = (ring.position + dir + 4) % 4;
    activeRingIndex = (ringIdx + 1) % puzzleRings.length;

    const alignedCount = puzzleRings.filter((r) => r.position === r.target).length;
    const allAligned = alignedCount === puzzleRings.length;
    if (allAligned) {
      ringFeedback = { type: "correct", timer: 1.5 };
      const gainedAether = Math.min(MAX_AETHER - aether, 3);
      aether += gainedAether;
      score += 75;
      condenseVapor("left", 50);
      condenseVapor("right", 50);
      setStatus(`✅ Correct alignment! Condensed vapor into liquid (+75 Score, +${gainedAether} Aether)!`);
      // Scramble rings for next alignment
      puzzleRings.forEach((r, i) => {
        r.position = (i + 1 + Math.floor(Math.random() * 2)) % 4;
      });
    } else if (ring.position === ring.target) {
      ringFeedback = { type: "correct", timer: 0.5 };
      setStatus(`✓ Ring ${ringIdx + 1} aligned (${alignedCount}/3 aligned).`);
    } else {
      ringFeedback = { type: "incorrect", timer: 0.8 };
      setStatus(`❌ Ring ${ringIdx + 1} misaligned (${alignedCount}/3 aligned).`);
    }
    renderHUD();
    checkEndConditions();
  }

  function isNearMachinery() {
    const cx = canvas.width / 2;
    return Math.abs(player.x - cx) < 90 && player.y > 220;
  }

  function condenseVapor(side, amount) {
    condensedLiquid[side] = Math.min(100, condensedLiquid[side] + amount);
    if (condensedLiquid[side] >= 100) {
      condensedLiquid[side] = 0;
      const bonusAether = Math.min(MAX_AETHER - aether, 1);
      aether += bonusAether;
      score += 50;
      setStatus(`💧 ${side === "left" ? "Aether" : "Solar"} flask condensed! +50 Score & +${bonusAether} Aether!`);
    }
  }

  function interactWithMachinery() {
    if (gameState !== GAME_STATES.PLAYING || !isNearMachinery()) return;
    if (selectedPipe === currentVapor.targetPipe) {
      const gainedAether = Math.min(MAX_AETHER - aether, 2);
      aether += gainedAether;
      score += 40;
      setStatus(`✅ Condensed ${currentVapor.name} via ${currentVapor.pipeLabel}! +40 Score & +${gainedAether} Aether.`);
      condenseVapor(selectedPipe === 1 ? "right" : "left", 35);
    } else {
      hull = Math.max(0, hull - 10);
      setStatus(`⚠️ Wrong pipe for ${currentVapor.name}! Backfire -10% Hull.`);
      checkEndConditions();
    }
    currentVapor = VAPOR_FRACTIONS[Math.floor(Math.random() * VAPOR_FRACTIONS.length)];
    renderHUD();
    checkEndConditions();
  }

  function switchPipe() {
    if (gameState !== GAME_STATES.PLAYING) return;
    selectedPipe = (selectedPipe + 1) % 3;
    const labels = ["Left Pipe", "Right Pipe", "Top Pipe"];
    setStatus(`Selected pathway: ${labels[selectedPipe]}.`);
  }

  function drawPlayer() {
    const bob = Math.sin(animTime * 3) * 1.5;
    const px = player.x;
    const py = player.y + bob;

    ctx.save();

    // Boots
    ctx.fillStyle = "#1a110b";
    ctx.fillRect(px - 7, py - 6, 5, 6);
    ctx.fillRect(px + 2, py - 6, 5, 6);

    // Alchemist coat / torso
    ctx.fillStyle = "#2b4c7e";
    ctx.fillRect(px - 9, py - 24, 18, 18);

    // Brass belt
    ctx.fillStyle = "#e2b758";
    ctx.fillRect(px - 9, py - 12, 18, 3);

    // Head
    ctx.fillStyle = "#f1c27d";
    ctx.beginPath();
    ctx.arc(px, py - 30, 7, 0, Math.PI * 2);
    ctx.fill();

    // Pirate/Alchemist tricorn hat
    ctx.fillStyle = "#1b1410";
    ctx.beginPath();
    ctx.moveTo(px - 12, py - 34);
    ctx.lineTo(px + 12, py - 34);
    ctx.lineTo(px + 6, py - 42);
    ctx.lineTo(px - 6, py - 42);
    ctx.closePath();
    ctx.fill();

    // Glowing Aether flask in hand
    ctx.fillStyle = "#4fd1c5";
    ctx.beginPath();
    ctx.arc(px + 11 * player.facing, py - 15, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawPuzzleRings(cx, cy) {
    // Feedback aura for correct / incorrect ring configurations
    if (ringFeedback.timer > 0) {
      ctx.save();
      ctx.strokeStyle = ringFeedback.type === "correct"
        ? `rgba(72, 187, 120, ${Math.min(1, ringFeedback.timer)})`
        : `rgba(245, 101, 101, ${Math.min(1, ringFeedback.timer)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Target alignment marker at top (-PI/2)
    ctx.fillStyle = "#e2b758";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 76);
    ctx.lineTo(cx - 5, cy - 84);
    ctx.lineTo(cx + 5, cy - 84);
    ctx.closePath();
    ctx.fill();

    puzzleRings.forEach((ring, idx) => {
      const isAligned = ring.position === ring.target;
      const isSelected = idx === activeRingIndex;
      ctx.strokeStyle = isAligned
        ? "rgba(79, 209, 197, 0.85)"
        : isSelected
          ? "rgba(226, 183, 88, 0.85)"
          : "rgba(140, 90, 50, 0.6)";
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.radius, 0, Math.PI * 2);
      ctx.stroke();

      // Current alignment notch on ring
      const angle = ring.position * (Math.PI / 2) - Math.PI / 2;
      const nx = cx + Math.cos(angle) * ring.radius;
      const ny = cy + Math.sin(angle) * ring.radius;
      ctx.fillStyle = isAligned ? "#4fd1c5" : "#e2b758";
      ctx.beginPath();
      ctx.arc(nx, ny, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function rotatePuzzleRing(ringIdx = activeRingIndex, dir = 1) {
    if (gameState !== GAME_STATES.PLAYING) return;
    const ring = puzzleRings[ringIdx];
    ring.position = (ring.position + dir + 4) % 4;
    activeRingIndex = (ringIdx + 1) % puzzleRings.length;

    const alignedCount = puzzleRings.filter((r) => r.position === r.target).length;
    const allAligned = alignedCount === puzzleRings.length;
    if (allAligned) {
      ringFeedback = { type: "correct", timer: 1.5 };
      const gainedAether = Math.min(MAX_AETHER - aether, 3);
      aether += gainedAether;
      score += 75;
      condenseVapor("left", 50);
      condenseVapor("right", 50);
      setStatus(`✅ Correct alignment! Condensed vapor into liquid (+75 Score, +${gainedAether} Aether)!`);
      // Scramble rings for next alignment
      puzzleRings.forEach((r, i) => {
        r.position = (i + 1 + Math.floor(Math.random() * 2)) % 4;
      });
    } else if (ring.position === ring.target) {
      ringFeedback = { type: "correct", timer: 0.5 };
      setStatus(`✓ Ring ${ringIdx + 1} aligned (${alignedCount}/3 aligned).`);
    } else {
      ringFeedback = { type: "incorrect", timer: 0.8 };
      setStatus(`❌ Ring ${ringIdx + 1} misaligned (${alignedCount}/3 aligned).`);
    }
    renderHUD();
    checkEndConditions();
  }

  function renderAll() {
    renderCanvas();
    renderGrid();
    renderHUD();
    renderQueue();
  }

  function renderGrid() {
    gridEl.innerHTML = "";
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const cellData = grid[r][c];
        const cellBtn = document.createElement("button");
        cellBtn.type = "button";
        cellBtn.className = "cell" + (cellData ? " filled" : "");
        cellBtn.setAttribute("role", "gridcell");
        cellBtn.setAttribute("aria-label", cellData ? `${cellData.name} at row ${r + 1} col ${c + 1}` : `Empty cell row ${r + 1} col ${c + 1}`);

        if (cellData) {
          cellBtn.innerHTML = `<span>${cellData.symbol}</span><span class="cell-label">${cellData.name}</span>`;
        } else {
          cellBtn.addEventListener("click", () => handleCellClick(r, c));
        }

        gridEl.appendChild(cellBtn);
      }
    }
  }

  function renderHUD() {
    hullValueEl.textContent = `${hull}%`;
    hullBarEl.style.width = `${hull}%`;

    aetherValueEl.textContent = `${aether} / ${MAX_AETHER}`;
    aetherBarEl.style.width = `${(aether / MAX_AETHER) * 100}%`;

    scoreValueEl.textContent = score;

    if (turnsUntilHazard <= 1) {
      hazardValueEl.textContent = "Imminent! (Next turn)";
      hazardValueEl.classList.add("warning");
    } else {
      hazardValueEl.textContent = `Calm (${turnsUntilHazard} turns)`;
      hazardValueEl.classList.remove("warning");
    }

    const isPlaying = gameState === GAME_STATES.PLAYING;
    cannonBtn.disabled = !isPlaying || aether < 5;
    repairBtn.disabled = !isPlaying || aether < 4 || hull >= 100;
  }

  function renderQueue() {
    currentEssenceEl.innerHTML = `<span>${currentElement.symbol}</span><span class="cell-label">${currentElement.name}</span>`;
    nextEssenceEl.innerHTML = `<span>${nextElement.symbol}</span>`;
  }

  function handleCellClick(r, c) {
    if (gameState !== GAME_STATES.PLAYING || grid[r][c] !== null) return;

    grid[r][c] = currentElement;
    currentElement = nextElement;
    nextElement = randomElement();

    const clearedCount = checkAndClearMatches();
    if (clearedCount > 0) {
      const gainedAether = Math.min(MAX_AETHER - aether, clearedCount);
      aether += gainedAether;
      const gainedScore = clearedCount * 30;
      score += gainedScore;
      setStatus(`Transmuted ${clearedCount} essences! +${gainedScore} Score, +${gainedAether} Aether.`);
    } else {
      setStatus(`Placed ${grid[r][c].name}.`);
    }

    advanceTurn();
    renderAll();
    checkEndConditions();
  }

  function checkAndClearMatches() {
    const toClear = new Set();

    // Horizontal matches (3+)
    for (let r = 0; r < GRID_SIZE; r++) {
      let run = 1;
      for (let c = 1; c < GRID_SIZE; c++) {
        if (grid[r][c] && grid[r][c - 1] && grid[r][c].id === grid[r][c - 1].id) {
          run++;
        } else {
          if (run >= 3) {
            for (let k = c - run; k < c; k++) toClear.add(`${r},${k}`);
          }
          run = 1;
        }
      }
      if (run >= 3) {
        for (let k = GRID_SIZE - run; k < GRID_SIZE; k++) toClear.add(`${r},${k}`);
      }
    }

    // Vertical matches (3+)
    for (let c = 0; c < GRID_SIZE; c++) {
      let run = 1;
      for (let r = 1; r < GRID_SIZE; r++) {
        if (grid[r][c] && grid[r - 1][c] && grid[r][c].id === grid[r - 1][c].id) {
          run++;
        } else {
          if (run >= 3) {
            for (let k = r - run; k < r; k++) toClear.add(`${k},${c}`);
          }
          run = 1;
        }
      }
      if (run >= 3) {
        for (let k = GRID_SIZE - run; k < GRID_SIZE; k++) toClear.add(`${k},${c}`);
      }
    }

    toClear.forEach((key) => {
      const [r, c] = key.split(",").map(Number);
      grid[r][c] = null;
    });

    return toClear.size;
  }

  function advanceTurn() {
    turnsUntilHazard--;
    if (turnsUntilHazard <= 0) {
      const hazard = HAZARDS[Math.floor(Math.random() * HAZARDS.length)];
      hull = Math.max(0, hull - 20);
      turnsUntilHazard = HAZARD_INTERVAL;
      setStatus(`⚠️ ${hazard} struck the galleon! -20% Hull.`);
    }
  }

  function checkEndConditions() {
    if (hull <= 0) {
      endGame("Your galleon's hull was shattered by the abyss.");
      return;
    }

    if (score >= levelTarget) {
      levelCompleteMsgEl.textContent = `Level ${level} complete! Score: ${score}.`;
      setGameState(GAME_STATES.LEVEL_COMPLETE);
      return;
    }

    const hasEmpty = grid.some((row) => row.some((cell) => cell === null));
    if (!hasEmpty) {
      endGame("The Alembic Grid overflowed with unrefined essences!");
    }
  }

  function endGame(reason) {
    gameoverReasonEl.textContent = reason;
    finalScoreEl.textContent = score;
    setGameState(GAME_STATES.GAME_OVER);
  }

  // Ship Actions
  cannonBtn.addEventListener("click", () => {
    if (gameState !== GAME_STATES.PLAYING || aether < 5) return;
    aether -= 5;
    score += 50;
    turnsUntilHazard = HAZARD_INTERVAL;

    // Clear up to 2 random filled tiles to give breathing room
    const filled = [];
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (grid[r][c] !== null) filled.push([r, c]);
      }
    }
    for (let i = 0; i < 2 && filled.length > 0; i++) {
      const idx = Math.floor(Math.random() * filled.length);
      const [r, c] = filled.splice(idx, 1)[0];
      grid[r][c] = null;
    }

    setStatus("🔥 Aether Cannon fired! Hazard repelled (+50 Score).");
    renderAll();
  });

  repairBtn.addEventListener("click", () => {
    if (gameState !== GAME_STATES.PLAYING || aether < 4 || hull >= 100) return;
    aether -= 4;
    hull = Math.min(100, hull + 25);
    setStatus("🛠️ Hull patched! +25% Hull Integrity.");
    renderAll();
  });

  // Modals & Controls
  document.getElementById("start-btn").addEventListener("click", () => initGame(true));
  document.getElementById("restart-btn").addEventListener("click", () => initGame(true));
  document.getElementById("play-again-btn").addEventListener("click", () => initGame(true));
  document.getElementById("next-level-btn").addEventListener("click", startNextLevel);
  pauseBtn.addEventListener("click", () => {
    if (gameState === GAME_STATES.PLAYING) setGameState(GAME_STATES.PAUSED);
  });
  document.getElementById("resume-btn").addEventListener("click", () => {
    if (gameState === GAME_STATES.PAUSED) setGameState(GAME_STATES.PLAYING);
  });
  document.getElementById("menu-from-pause-btn").addEventListener("click", () => initGame(false));
  document.getElementById("menu-from-gameover-btn").addEventListener("click", () => initGame(false));
  document.getElementById("help-btn").addEventListener("click", () => helpModal.classList.remove("hidden"));
  document.getElementById("close-help-btn").addEventListener("click", () => helpModal.classList.add("hidden"));

  window.addEventListener("keydown", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      keys.jump = true;
      if (gameState === GAME_STATES.PLAYING) e.preventDefault();
    }
    if (e.code === "KeyE") {
      interactWithMachinery();
    }
    if (e.code === "KeyF") {
      switchPipe();
    }
    if (e.code === "KeyR") {
      rotatePuzzleRing(activeRingIndex, 1);
    }
    if (e.code === "KeyQ") {
      rotatePuzzleRing(activeRingIndex, -1);
    }
    if (e.code === "Digit1") rotatePuzzleRing(0, 1);
    if (e.code === "Digit2") rotatePuzzleRing(1, 1);
    if (e.code === "Digit3") rotatePuzzleRing(2, 1);
  });

  canvas.addEventListener("click", (e) => {
    if (gameState !== GAME_STATES.PLAYING) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const cx = canvas.width / 2;
    const cy = canvas.height / 2 - 8;
    const dist = Math.hypot(x - cx, y - cy);

    const hitIdx = puzzleRings.findIndex((r) => Math.abs(dist - r.radius) < 9);
    if (hitIdx !== -1) {
      rotatePuzzleRing(hitIdx, 1);
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") keys.jump = false;
  });

  initGame(false);
})();
