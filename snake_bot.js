// snake bot for vert.nyc
// bfs shortest path to food, chases tail when unsafe, flood fill as last resort
(function snakeBot() {
  "use strict";

  const CELL    = 20;
  const TICK_MS = 50;
  const k = (x, y) => `${x},${y}`;

  const DIRS = [
    { dx:  0, dy: -1, key: "w" },
    { dx:  0, dy:  1, key: "s" },
    { dx: -1, dy:  0, key: "a" },
    { dx:  1, dy:  0, key: "d" },
  ];
  const OPPOSITE = { w: "s", s: "w", a: "d", d: "a" };
  const ADJ = [[0,-1],[0,1],[-1,0],[1,0]];

  function getSnakeGameEl() {
    const els = document.querySelectorAll("#snakeGame");
    for (const el of els) {
      if (el.offsetParent !== null || el.offsetWidth > 0) return el;
    }
    return els[0] || null;
  }

  function getGameContainer(gameEl) {
    return gameEl ? gameEl.querySelector("div[class*='relative']") : null;
  }

  function getGridSize(container) {
    if (!container) return 13;
    const match = container.className.match(/w-\[(\d+)px\]/);
    const px = match ? parseInt(match[1]) : container.offsetWidth || 260;
    return Math.round(px / CELL);
  }

  function readState(container) {
    if (!container) return null;
    const divs = container.querySelectorAll("div[style*='left']");
    const snake = [];
    let food = null;
    divs.forEach((div) => {
      const cls  = div.className || "";
      const left = parseInt(div.style.left);
      const top  = parseInt(div.style.top);
      if (isNaN(left) || isNaN(top) || div.style.width !== "20px") return;
      const pos = { x: left / CELL, y: top / CELL };
      if      (cls.includes("7DF39D")) snake.push(pos);
      else if (cls.includes("F4F0E4")) food = pos;
    });
    return { snake, food };
  }

  function isOverlayVisible(gameEl) {
    return !!gameEl.querySelector("div[class*='bg-black']");
  }

  function sendKey(key, gameEl) {
    if (!gameEl) return;
    gameEl.focus();
    const map = {
      w: { key: "w", code: "KeyW",  arrow: "ArrowUp"   },
      a: { key: "a", code: "KeyA",  arrow: "ArrowLeft"  },
      s: { key: "s", code: "KeyS",  arrow: "ArrowDown"  },
      d: { key: "d", code: "KeyD",  arrow: "ArrowRight" },
      p: { key: "p", code: "KeyP",  arrow: null         },
      r: { key: "r", code: "KeyR",  arrow: null         },
    };
    const m = map[key];
    if (!m) return;
    for (const target of [gameEl, document]) {
      for (const type of ["keydown", "keyup"]) {
        target.dispatchEvent(new KeyboardEvent(type,
          { key: m.key, code: m.code, bubbles: true, cancelable: true }));
        if (m.arrow)
          target.dispatchEvent(new KeyboardEvent(type,
            { key: m.arrow, code: m.arrow, bubbles: true, cancelable: true }));
      }
    }
  }

  function dirKey(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    if (dx === 1) return "d";
    if (dx === -1) return "a";
    if (dy === 1) return "s";
    if (dy === -1) return "w";
    return null;
  }

  function bfsPath(from, to, blocked, N) {
    if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
    if (blocked.has(k(to.x, to.y))) return null;
    const visited = new Set([k(from.x, from.y)]);
    const queue = [{ x: from.x, y: from.y, parent: null }];
    while (queue.length) {
      const cur = queue.shift();
      for (const [dx, dy] of ADJ) {
        const nx = cur.x + dx, ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const nk = k(nx, ny);
        if (visited.has(nk) || blocked.has(nk)) continue;
        visited.add(nk);
        const node = { x: nx, y: ny, parent: cur };
        if (nx === to.x && ny === to.y) {
          const path = [];
          let n = node;
          while (n) { path.push({ x: n.x, y: n.y }); n = n.parent; }
          return path.reverse();
        }
        queue.push(node);
      }
    }
    return null;
  }

  function canReach(from, to, blocked, N) {
    if (from.x === to.x && from.y === to.y) return true;
    if (blocked.has(k(to.x, to.y))) return false;
    const visited = new Set([k(from.x, from.y)]);
    const queue = [from];
    while (queue.length) {
      const cur = queue.shift();
      for (const [dx, dy] of ADJ) {
        const nx = cur.x + dx, ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const nk = k(nx, ny);
        if (visited.has(nk) || blocked.has(nk)) continue;
        if (nx === to.x && ny === to.y) return true;
        visited.add(nk);
        queue.push({ x: nx, y: ny });
      }
    }
    return false;
  }

  function floodFill(start, blocked, N) {
    const visited = new Set([k(start.x, start.y)]);
    const queue = [start];
    let count = 0;
    while (queue.length) {
      const cur = queue.shift();
      count++;
      for (const [dx, dy] of ADJ) {
        const nx = cur.x + dx, ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const nk = k(nx, ny);
        if (visited.has(nk) || blocked.has(nk)) continue;
        visited.add(nk);
        queue.push({ x: nx, y: ny });
      }
    }
    return count;
  }

  function simulateFollow(pathNodes, snakeAll) {
    const body = snakeAll.map(p => ({ x: p.x, y: p.y }));
    for (let i = 1; i < pathNodes.length; i++) {
      const isLast = (i === pathNodes.length - 1);
      body.unshift({ x: pathNodes[i].x, y: pathNodes[i].y });
      if (!isLast) body.pop();
    }
    return body;
  }

  function getMove(head, snakeAll, food, N, curDir) {
    const total    = N * N;
    const snakeLen = snakeAll.length;
    const tail     = snakeAll[snakeAll.length - 1];
    const bodySet  = new Set(snakeAll.slice(1).map(p => k(p.x, p.y)));

    function validKey(key) {
      if (!key) return false;
      if (curDir && key === OPPOSITE[curDir]) return false;
      return true;
    }

    // bfs to food
    const foodPath = bfsPath(head, food, bodySet, N);

    if (foodPath && foodPath.length >= 2) {
      if (snakeLen <= 100) {
        const key = dirKey(foodPath[0], foodPath[1]);
        if (validKey(key)) return key;
      } else {
        // simulate eating and check if we can still reach tail after
        const afterEat   = simulateFollow(foodPath, snakeAll);
        const newHead    = afterEat[0];
        const newTail    = afterEat[afterEat.length - 1];
        const newBodySet = new Set(afterEat.slice(1).map(p => k(p.x, p.y)));

        const safe = canReach(newHead, newTail, newBodySet, N);

        let spaceOk = true;
        if (snakeLen > total * 0.4) {
          const space = floodFill(newHead, newBodySet, N);
          spaceOk = space >= afterEat.length;
        }

        if (safe && spaceOk) {
          const key = dirKey(foodPath[0], foodPath[1]);
          if (validKey(key)) return key;
        }
      }
    }

    // chase tail
    const tailBlocked = new Set(bodySet);
    tailBlocked.delete(k(tail.x, tail.y));

    const tailPath = bfsPath(head, tail, tailBlocked, N);
    if (tailPath && tailPath.length >= 2) {
      const key = dirKey(tailPath[0], tailPath[1]);
      if (validKey(key)) return key;
    }

    // flood fill fallback
    let bestKey = null, bestScore = -1;
    for (const d of DIRS) {
      if (curDir && d.key === OPPOSITE[curDir]) continue;
      const nx = head.x + d.dx, ny = head.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      if (bodySet.has(k(nx, ny))) continue;

      const moveBody = new Set(bodySet);
      moveBody.add(k(head.x, head.y));
      const eating = (nx === food.x && ny === food.y);
      if (!eating && snakeLen > 1) {
        moveBody.delete(k(tail.x, tail.y));
      }

      const space = floodFill({ x: nx, y: ny }, moveBody, N);
      const reachTail = canReach({ x: nx, y: ny }, tail, moveBody, N) ? 10000 : 0;
      const score = reachTail + space;
      if (score > bestScore) { bestScore = score; bestKey = d.key; }
    }
    return bestKey;
  }

  let direction   = null;
  let tickCount   = 0;
  let lastScore   = -1;
  let bestScore   = 0;
  let prevHeadKey = null;

  function tick() {
    const gameEl = getSnakeGameEl();
    if (!gameEl) return;

    if (isOverlayVisible(gameEl)) {
      tickCount++;
      if (tickCount > 3) {
        console.log(`game over - score: ${lastScore} | best: ${bestScore}`);
        sendKey("r", gameEl);
        setTimeout(() => sendKey("p", gameEl), 300);
        direction = null; prevHeadKey = null; tickCount = 0;
      }
      return;
    }
    tickCount = 0;

    const container = getGameContainer(gameEl);
    const state     = readState(container);
    if (!state || state.snake.length === 0 || !state.food) {
      sendKey("p", gameEl);
      return;
    }

    const gridSize = getGridSize(container);
    const head     = state.snake[0];
    const score    = state.snake.length - 1;
    const headKey  = k(head.x, head.y);

    if (headKey === prevHeadKey) return;
    prevHeadKey = headKey;

    if (score !== lastScore) {
      lastScore = score;
      if (score > bestScore) bestScore = score;
    }

    const move = getMove(head, state.snake, state.food, gridSize, direction);
    if (move) {
      sendKey(move, gameEl);
      direction = move;
    }
  }

  if (window._snakeBotInterval) clearInterval(window._snakeBotInterval);
  window._snakeBotInterval = setInterval(tick, TICK_MS);
  console.log("snake bot running");

  const gameEl = getSnakeGameEl();
  if (gameEl) { gameEl.focus(); sendKey("p", gameEl); }
})();
