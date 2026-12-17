(() => {
  const size = 6;
  const themes = [
    [
      "On the farm",
      ["HEN", "PIG", "COW", "BARN", "HAY", "DUCK", "GOAT", "WOOL"],
    ],
    [
      "At the beach",
      ["SAND", "WAVE", "SHELL", "CRAB", "TIDE", "DUNE", "GULL", "KITE"],
    ],
    [
      "In the garden",
      ["LEAF", "SEED", "ROOT", "STEM", "BUD", "ROSE", "SOIL", "VINE"],
    ],
    [
      "Fruit bowl",
      ["APPLE", "PEAR", "LIME", "PLUM", "MANGO", "GRAPE", "KIWI", "MELON"],
    ],
    [
      "Night sky",
      ["MOON", "STAR", "SPACE", "MARS", "COMET", "EARTH", "GLOW", "ORBIT"],
    ],
    [
      "At school",
      ["BOOK", "RULER", "PEN", "DESK", "CHALK", "CLASS", "PAPER", "BELL"],
    ],
    [
      "Woodland walk",
      ["FOX", "DEER", "OWL", "PINE", "FERN", "MOSS", "ACORN", "BEAR"],
    ],
    [
      "Make some music",
      ["DRUM", "HARP", "FLUTE", "BAND", "NOTE", "SONG", "BEAT", "HORN"],
    ],
  ];
  const directions = [
    [1, 0],
    [0, 1],
  ];
  const today = () => new Date().toISOString().slice(0, 10);
  const date = today();
  const day = Date.parse(date + "T00:00:00Z") / 86400000;
  const [theme, pool] = themes[day % themes.length];
  let seed = (day * 2654435761) >>> 0;
  function random(limit) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * limit);
  }
  function shuffle(values) {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = random(i + 1);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
  const words = shuffle(pool).slice(0, 3);
  function lines(length) {
    const result = [];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        for (const [dx, dy] of directions) {
          if (x + dx * (length - 1) >= size || y + dy * (length - 1) >= size)
            continue;
          result.push(
            Array.from({ length }, (_, k) => (y + k * dy) * size + x + k * dx),
          );
        }
    return result;
  }
  function buildBoard() {
    for (let attempt = 0; attempt < 40; attempt++) {
      const grid = Array(size * size).fill(""),
        paths = [];
      for (const word of words) {
        const options = lines(word.length).filter((line) =>
          line.every((n, i) => !grid[n] || grid[n] === word[i]),
        );
        if (!options.length) break;
        const line = options[random(options.length)];
        line.forEach((n, i) => {
          grid[n] = word[i];
        });
        paths.push(line);
      }
      if (paths.length !== words.length) continue;
      for (let i = 0; i < grid.length; i++)
        if (!grid[i]) grid[i] = String.fromCharCode(65 + random(26));
      // Keep every listed word unambiguous, including a reverse reading of a line.
      if (
        words.every(
          (w) =>
            lines(w.length).filter((line) => {
              const text = line.map((n) => grid[n]).join("");
              return text === w || [...text].reverse().join("") === w;
            }).length === 1,
        )
      )
        return { grid, paths };
    }
    // Separate the three words with rows of filler if random placement is exhausted.
    const grid = Array(size * size).fill("Z");
    const paths = words.map((word, i) =>
      Array.from(word, (letter, k) => {
        const n = 2 * i * size + k;
        grid[n] = letter;
        return n;
      }),
    );
    return { grid, paths };
  }
  const { grid, paths } = buildBoard();
  const board = document.querySelector("#grid"),
    list = document.querySelector("#words");
  const score = document.querySelector("#score"),
    status = document.querySelector("#status");
  const dateEl = document.querySelector("#puzzle-date");
  dateEl.dateTime = date;
  dateEl.textContent = new Intl.DateTimeFormat("en", {
    dateStyle: "full",
    timeZone: "UTC",
  }).format(new Date(date + "T12:00:00Z"));
  document.querySelector("#theme").textContent = theme;
  // Separate local flags let two open tabs find different words without overwriting each other.
  const prefix = "kiddo-daily-word-search-v1:";
  const storageKey = (word) => prefix + date + ":" + word;
  const found = new Set();
  try {
    for (const key of Object.keys(localStorage)) {
      if (
        key.startsWith(prefix) &&
        key.slice(prefix.length, prefix.length + 10) < date
      )
        localStorage.removeItem(key);
    }
    for (const word of words)
      if (localStorage.getItem(storageKey(word)) === "1") found.add(word);
  } catch {}
  const cells = [],
    clues = [];
  for (let r = 0; r < size; r++) {
    const row = document.createElement("div");
    row.className = "grid-row";
    row.setAttribute("role", "row");
    for (let c = 0; c < size; c++) {
      const i = r * size + c,
        cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cell";
      cell.setAttribute("role", "gridcell");
      cell.dataset.cell = i;
      cell.setAttribute(
        "aria-label",
        grid[i] + ", row " + (r + 1) + ", column " + (c + 1),
      );
      cell.textContent = grid[i];
      cell.tabIndex = i === 0 ? 0 : -1;
      row.append(cell);
      cells.push(cell);
    }
    board.append(row);
  }
  for (const word of words) {
    const li = document.createElement("li");
    li.textContent = word;
    list.append(li);
    clues.push(li);
  }
  let selected = null,
    trace = [],
    drag = null,
    started = false,
    focused = 0;
  function paint() {
    const foundCells = new Set(
      paths.flatMap((line, i) => (found.has(words[i]) ? line : [])),
    );
    cells.forEach((cell, i) => {
      cell.classList.toggle("found", foundCells.has(i));
      cell.classList.toggle("selected", i === selected);
      cell.classList.toggle("tracing", trace.includes(i));
      cell.setAttribute(
        "aria-selected",
        String(i === selected || foundCells.has(i)),
      );
    });
    clues.forEach((c, i) => {
      c.classList.toggle("solved", found.has(words[i]));
      c.setAttribute(
        "aria-label",
        words[i] + (found.has(words[i]) ? ", found" : ""),
      );
    });
    score.textContent = found.size + " of " + words.length;
  }
  function focus(i, options) {
    cells[focused].tabIndex = -1;
    focused = i;
    cells[i].tabIndex = 0;
    cells[i].focus(options);
  }
  function lineBetween(a, b) {
    const ax = a % size,
      ay = Math.floor(a / size),
      bx = b % size,
      by = Math.floor(b / size);
    if (ax !== bx && ay !== by) return [];
    const step = ax === bx ? size * Math.sign(by - ay) : Math.sign(bx - ax);
    return Array.from(
      { length: Math.abs(bx - ax) + Math.abs(by - ay) + 1 },
      (_, k) => a + k * step,
    );
  }
  function start() {
    if (!started && found.size < words.length) {
      window.KiddoMetrics?.start();
      window.KiddoMetrics?.dailyWordPlay?.(date);
      started = true;
    }
  }
  function answer(a, b) {
    const line = lineBetween(a, b);
    const match = paths.findIndex(
      (p) => (p[0] === a && p.at(-1) === b) || (p[0] === b && p.at(-1) === a),
    );
    if (match === -1 || !line.length)
      status.textContent = "Try another line. Look across or down.";
    else if (found.has(words[match]))
      status.textContent = words[match] + " is already marked.";
    else {
      found.add(words[match]); window.KiddoMetrics?.progress?.();
      try {
        if (today() === date)
          localStorage.setItem(storageKey(words[match]), "1");
      } catch {}
      status.textContent = "Found " + words[match] + ".";
      if (found.size === words.length) {
        window.KiddoMetrics?.end("win");
        status.textContent = "You found all three words!";
      }
    }
    selected = null;
    trace = [];
    paint();
  }
  function choose(i) {
    if (found.size === words.length) return;
    start();
    if (selected === null) {
      selected = i;
      status.textContent = "Choose the last letter.";
      paint();
    } else if (selected === i) {
      selected = null;
      status.textContent = "Selection cleared.";
      paint();
    } else answer(selected, i);
  }
  const at = (x, y) => {
    const element = document.elementFromPoint(x, y)?.closest("[data-cell]");
    return element && board.contains(element)
      ? Number(element.dataset.cell)
      : null;
  };
  board.addEventListener("pointerdown", (e) => {
    const i = at(e.clientX, e.clientY);
    if (
      i === null ||
      !e.isPrimary ||
      e.button !== 0 ||
      found.size === words.length
    )
      return;
    e.preventDefault();
    board.setPointerCapture(e.pointerId);
    focus(i, { preventScroll: true });
    start();
    drag = { id: e.pointerId, start: i };
    trace = [i];
    paint();
  });
  board.addEventListener("pointermove", (e) => {
    if (drag?.id !== e.pointerId) return;
    const i = at(e.clientX, e.clientY);
    trace = i === null ? [] : lineBetween(drag.start, i);
    paint();
  });
  board.addEventListener("pointerup", (e) => {
    if (drag?.id !== e.pointerId) return;
    const a = drag.start,
      b = at(e.clientX, e.clientY);
    drag = null;
    trace = [];
    if (b === null) paint();
    else if (a === b) choose(a);
    else answer(a, b);
  });
  for (const event of ["pointercancel", "lostpointercapture"])
    board.addEventListener(event, () => {
      if (drag) {
        drag = null;
        trace = [];
        paint();
      }
    });
  board.addEventListener("click", (e) => {
    const cell = e.target.closest("[data-cell]");
    if (cell && e.detail === 0) choose(Number(cell.dataset.cell));
  });
  board.addEventListener("keydown", (e) => {
    const cell = e.target.closest("[data-cell]");
    if (!cell) return;
    const i = Number(cell.dataset.cell),
      r = Math.floor(i / size),
      c = i % size;
    const steps = {
      ArrowLeft: r * size + Math.max(0, c - 1),
      ArrowRight: r * size + Math.min(size - 1, c + 1),
      ArrowUp: Math.max(0, r - 1) * size + c,
      ArrowDown: Math.min(size - 1, r + 1) * size + c,
      Home: r * size,
      End: r * size + size - 1,
    };
    if (e.key in steps) {
      e.preventDefault();
      focus(steps[e.key]);
    }
    if (e.key === "Escape") {
      selected = null;
      trace = [];
      status.textContent = "Selection cleared.";
      paint();
    }
  });
  window.addEventListener("storage", (event) => {
    const word = words.find((w) => storageKey(w) === event.key);
    if (word && event.newValue === "1") {
      found.add(word);
      if (found.size === words.length) {
        selected = null;
        trace = [];
        status.textContent = "All three words are found on this browser.";
      }
      paint();
    }
  });
  if (found.size === words.length)
    status.textContent = "You already found all three words today.";
  else if (found.size)
    status.textContent = "Your found words are saved on this browser.";
  paint();
  document.querySelector("#puzzle").hidden = false;
  function updateDate() {
    document.querySelector("#new-day").hidden = today() === date;
  }
  document.addEventListener("visibilitychange", updateDate);
  setInterval(updateDate, 60000);
})();
