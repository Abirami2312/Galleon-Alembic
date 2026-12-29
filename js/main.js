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

  let grid = [];
  let hull = 100;
  let aether = 0;
  let score = 0;
  let turnsUntilHazard = HAZARD_INTERVAL;
  let currentElement = null;
  let nextElement = null;
  let isGameOver = false;
  let animTime = 0;
  let lastTimestamp = 0;
  let loopStarted = false;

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

  const helpModal = document.getElementById("help-modal");
  const gameoverModal = document.getElementById("gameover-modal");
  const gameoverReasonEl = document.getElementById("gameover-reason");
  const finalScoreEl = document.getElementById("final-score-value");

  function randomElement() {
    return ELEMENTS[Math.floor(Math.random() * ELEMENTS.length)];
  }

  function initGame() {
    grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
    hull = 100;
    aether = 0;
    score = 0;
    turnsUntilHazard = HAZARD_INTERVAL;
    isGameOver = false;
    currentElement = randomElement();
    nextElement = randomElement();

    gameoverModal.classList.add("hidden");
    setStatus("Click any empty cell to place your current essence.");
    renderAll();

    if (!loopStarted) {
      loopStarted = true;
      lastTimestamp = performance.now();
      requestAnimationFrame(gameLoop);
    }
  }

  function update(deltaTime) {
    animTime += deltaTime;
  }

  function gameLoop(timestamp) {
    const deltaTime = (timestamp - lastTimestamp) / 1000;
    lastTimestamp = timestamp;

    update(deltaTime);
    renderCanvas();

    requestAnimationFrame(gameLoop);
  }

  function setStatus(msg) {
    statusMsgEl.textContent = msg;
  }

  function renderCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle animated ocean-alembic background
    const pulse = 0.5 + 0.5 * Math.sin(animTime * 2);
    const grad = ctx.createRadialGradient(
      canvas.width / 2,
      canvas.height / 2,
      20 + pulse * 12,
      canvas.width / 2,
      canvas.height / 2,
      canvas.width * 0.7
    );
    grad.addColorStop(0, aether >= 5 ? "#1b3a5c" : "#152845");
    grad.addColorStop(1, "#09111e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw 4x4 grid lines
    const cellSize = canvas.width / GRID_SIZE;
    ctx.strokeStyle = "#2a3f63";
    ctx.lineWidth = 2;
    for (let i = 1; i < GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cellSize, 0);
      ctx.lineTo(i * cellSize, canvas.height);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i * cellSize);
      ctx.lineTo(canvas.width, i * cellSize);
      ctx.stroke();
    }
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

    cannonBtn.disabled = isGameOver || aether < 5;
    repairBtn.disabled = isGameOver || aether < 4 || hull >= 100;
  }

  function renderQueue() {
    currentEssenceEl.innerHTML = `<span>${currentElement.symbol}</span><span class="cell-label">${currentElement.name}</span>`;
    nextEssenceEl.innerHTML = `<span>${nextElement.symbol}</span>`;
  }

  function handleCellClick(r, c) {
    if (isGameOver || grid[r][c] !== null) return;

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

    const hasEmpty = grid.some((row) => row.some((cell) => cell === null));
    if (!hasEmpty) {
      endGame("The Alembic Grid overflowed with unrefined essences!");
    }
  }

  function endGame(reason) {
    isGameOver = true;
    gameoverReasonEl.textContent = reason;
    finalScoreEl.textContent = score;
    gameoverModal.classList.remove("hidden");
    renderHUD();
  }

  // Ship Actions
  cannonBtn.addEventListener("click", () => {
    if (isGameOver || aether < 5) return;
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
    if (isGameOver || aether < 4 || hull >= 100) return;
    aether -= 4;
    hull = Math.min(100, hull + 25);
    setStatus("🛠️ Hull patched! +25% Hull Integrity.");
    renderAll();
  });

  // Modals & Controls
  document.getElementById("restart-btn").addEventListener("click", initGame);
  document.getElementById("play-again-btn").addEventListener("click", initGame);
  document.getElementById("help-btn").addEventListener("click", () => helpModal.classList.remove("hidden"));
  document.getElementById("close-help-btn").addEventListener("click", () => helpModal.classList.add("hidden"));

  initGame();
})();
