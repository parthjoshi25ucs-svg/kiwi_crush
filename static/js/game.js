/* Sugar Crumbs client. The server decides everything; this file only sends a level number
   or two cells, then animates the cascade steps the server returns. */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const SIZE = 8;
  const LEVEL_INFO = {
    1: { name: "Warm Oven", desc: "Score 5,000 points in 25 moves." },
    2: { name: "Sugar Glaze", desc: "Clear 20 glaze tiles in 22 moves." },
    3: { name: "Biscuit Tins", desc: "Collect 25 chocolate chip and 25 red velvet in 20 moves. Eight tins block the way." },
    4: { name: "Melting Chocolate", desc: "Clear 16 glaze tiles in 24 moves. Chocolate spreads after any move that melts none of it." },
  };
  const COLOR_NAMES = { chip: "Chip", velvet: "Velvet" };

  const els = {
    board: $("board"), tiles: $("tiles"), blockers: $("blockers"), pieces: $("pieces"),
    cursor: $("cursor"), live: $("live"), toast: $("toast"),
    level: $("hud-level"), moves: $("hud-moves"), goal: $("hud-goal"), score: $("hud-score"),
  };

  const S = {
    game: null,
    profile: { unlocked: [1], breadcrumbs: [] },
    pieces: new Map(),      // id -> { el, sprite, r, c, data }
    blockers: new Map(),    // "tin:r,c" / "choco:r,c" -> el
    glaze: new Set(),
    busy: false,
    selected: null,
    cursor: { r: 0, c: 0 },
    grabbed: false,
    gesture: null,
  };

  // ---------- small helpers ----------
  const key = (r, c) => r + "," + c;
  const cell = () => FX.cell;
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const wait = (s) => new Promise((res) => setTimeout(res, FX.reduced ? 0 : s * 1000));
  const inBounds = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;
  /* Resolve when a timeline finishes; empty timelines resolve at once. */
  const done = (tl) => (tl.getChildren().length === 0 ? Promise.resolve()
    : new Promise((res) => tl.eventCallback("onComplete", res)));

  function announce(text) { els.live.textContent = text; }

  let toastTween = null;
  function toast(text, seconds = 2.4) {
    els.toast.textContent = text;
    if (toastTween) toastTween.kill();
    toastTween = gsap.timeline()
      .to(els.toast, { opacity: 1, y: 0, duration: FX.dur(0.2) })
      .to(els.toast, { opacity: 0, duration: FX.dur(0.3), delay: seconds });
  }

  async function api(path, body) {
    const opts = body === undefined
      ? { method: "GET", credentials: "same-origin" }
      : { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    try {
      const resp = await fetch(path, opts);
      let data = {};
      try { data = await resp.json(); } catch (e) { /* non-JSON error page */ }
      return { status: resp.status, data };
    } catch (e) {
      toast("The oven lost its connection. Try again.");
      return { status: 0, data: {} };
    }
  }

  // ---------- board layers ----------
  function buildTiles() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const t = document.createElement("div");
        t.className = "tile" + ((r + c) % 2 ? " alt" : "");
        t.dataset.key = key(r, c);
        els.tiles.appendChild(t);
      }
    }
  }

  function tileAt(r, c) { return els.tiles.children[r * SIZE + c]; }

  function renderGlaze(list, animate) {
    const next = new Set(list.map(([r, c]) => key(r, c)));
    S.glaze.forEach((k) => {
      if (next.has(k)) return;
      const [r, c] = k.split(",").map(Number);
      const g = tileAt(r, c).querySelector(".glaze");
      if (!g) return;
      if (animate && !FX.reduced) {
        gsap.to(g, { scale: 1.3, opacity: 0, duration: 0.35, ease: "power2.out", onComplete: () => g.remove() });
      } else g.remove();
    });
    next.forEach((k) => {
      if (S.glaze.has(k)) return;
      const [r, c] = k.split(",").map(Number);
      const g = document.createElement("div");
      g.className = "glaze";
      tileAt(r, c).appendChild(g);
    });
    S.glaze = next;
  }

  function placeEl(el, r, c) { gsap.set(el, { x: c * cell(), y: r * cell() }); }

  function renderBlockers(board, animate) {
    const want = new Map();
    board.tins.forEach(([r, c]) => want.set("tin:" + key(r, c), [r, c, "tin"]));
    board.choco.forEach(([r, c]) => want.set("choco:" + key(r, c), [r, c, "choco"]));
    S.blockers.forEach((el, k) => {
      if (want.has(k)) return;
      S.blockers.delete(k);
      if (!animate || FX.reduced) { el.remove(); return; }
      const sprite = el.firstChild;
      if (k.startsWith("tin")) {
        const [r, c] = k.slice(4).split(",").map(Number);
        FX.burst(r, c, null, 8);
        gsap.to(sprite, { rotation: 25, scale: 1.25, opacity: 0, duration: 0.35, ease: "back.in(2)", onComplete: () => el.remove() });
      } else {
        gsap.to(sprite, { scaleY: 0.1, scaleX: 1.3, opacity: 0, duration: 0.4, ease: "power2.in", onComplete: () => el.remove() });
      }
    });
    want.forEach(([r, c, kind], k) => {
      if (S.blockers.has(k)) return;
      const el = document.createElement("div");
      el.className = "blocker " + kind;
      el.innerHTML = '<div class="sprite"><div class="wob">'
        + (kind === "tin" ? Art.tin() : Art.choco()) + "</div></div>";
      els.blockers.appendChild(el);
      placeEl(el, r, c);
      S.blockers.set(k, el);
      if (animate && !FX.reduced) {
        gsap.from(el.firstChild, { scale: 0, transformOrigin: "50% 50%", duration: 0.45, ease: "back.out(2)" });
      }
    });
  }

  function renderLayers(board, animate) {
    renderGlaze(board.glaze, animate);
    renderBlockers(board, animate);
  }

  // ---------- pieces ----------
  function makePiece(p, r, c) {
    const el = document.createElement("div");
    el.className = "piece";
    const sprite = document.createElement("div");
    sprite.className = "sprite";
    sprite.innerHTML = '<div class="wob">' + Art.cookie(p.c, p.s) + "</div>";
    el.appendChild(sprite);
    els.pieces.appendChild(el);
    const entry = { el, sprite, wob: sprite.firstChild, r, c, data: p };
    S.pieces.set(p.id, entry);
    placeEl(el, r, c);
    // Idle life: every cookie breathes on its own clock (transform-only).
    if (!FX.reduced) {
      gsap.to(entry.wob, {
        y: Math.random() * 4 - 2, rotation: Math.random() * 6 - 3,
        duration: 1.1 + Math.random() * 1.2, ease: "sine.inOut",
        yoyo: true, repeat: -1, delay: Math.random(),
      });
    }
    const svgEl = sprite.querySelector("svg");
    if (p.s && svgEl && !FX.reduced) {
      // Shimmer stays on the inner <svg> so it never fights squash/stretch on the sprite.
      gsap.to(svgEl, { rotation: p.s === "rainbow" ? 360 : 0, scale: p.s === "rainbow" ? 1 : 1.06,
        duration: p.s === "rainbow" ? 6 : 0.8,
        repeat: -1, yoyo: p.s !== "rainbow", ease: p.s === "rainbow" ? "none" : "sine.inOut" });
    }
    return entry;
  }

  function removePiece(id) {
    const entry = S.pieces.get(id);
    if (!entry) return;
    S.pieces.delete(id);
    gsap.killTweensOf([entry.el, entry.sprite, entry.wob, entry.sprite.querySelector("svg")]);
    entry.el.remove();
  }

  function land(entry) {
    if (FX.reduced) return;
    gsap.fromTo(entry.sprite, { scaleX: 1.18, scaleY: 0.8 },
      { scaleX: 1, scaleY: 1, duration: 0.35, ease: "elastic.out(1, 0.45)" });
    if (Math.random() < 0.12) FX.sparkleAt(entry.r, entry.c);
  }

  /* Move every piece to where the snapshot says it is. New pieces fall in from above. */
  function syncBoard(board, mode = "fall") {
    const tl = gsap.timeline();
    const seen = new Set();
    const spawnCount = new Array(SIZE).fill(0);
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board.pieces[r][c];
        if (p && !S.pieces.has(p.id)) spawnCount[c]++;
      }
    }
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const p = board.pieces[r][c];
        if (!p) continue;
        seen.add(p.id);
        let entry = S.pieces.get(p.id);
        if (!entry) entry = makePiece(p, r - spawnCount[c] - (mode === "intro" ? SIZE : 0), c);
        if (entry.r === r && entry.c === c) continue;
        const dist = Math.hypot(r - entry.r, c - entry.c);
        entry.r = r;
        entry.c = c;
        if (FX.reduced) { placeEl(entry.el, r, c); continue; }
        const delay = mode === "intro" ? c * 0.05 + (SIZE - r) * 0.03 : c * 0.012;
        if (mode === "shuffle") {
          tl.to(entry.el, { x: c * cell(), y: r * cell(), duration: 0.55, ease: "power3.inOut" }, Math.random() * 0.15);
        } else {
          tl.to(entry.el, { x: c * cell(), y: r * cell(), duration: 0.14 + 0.055 * dist, ease: "power2.in",
            onComplete: () => land(entry) }, delay);
        }
      }
    }
    S.pieces.forEach((_, id) => { if (!seen.has(id)) removePiece(id); });
    return tl;
  }

  function layout() {
    FX.cell = els.board.clientWidth / SIZE;
    S.pieces.forEach((e) => placeEl(e.el, e.r, e.c));
    S.blockers.forEach((el, k) => {
      const [r, c] = k.split(":")[1].split(",").map(Number);
      placeEl(el, r, c);
    });
    placeEl(els.cursor, S.cursor.r, S.cursor.c);
  }

  // ---------- HUD ----------
  function goalText(goal) {
    if (goal.type === "score") return fmt(Math.min(goal.value, goal.target)) + " / " + fmt(goal.target);
    if (goal.type === "glaze") return "Glaze " + Math.min(goal.value, goal.target) + "/" + goal.target;
    return Object.keys(goal.targets)
      .map((k) => (COLOR_NAMES[k] || k) + " " + Math.min(goal.values[k], goal.targets[k]) + "/" + goal.targets[k])
      .join("  ");
  }

  function pop(el) {
    if (!FX.reduced) gsap.fromTo(el, { scale: 1.35 }, { scale: 1, duration: 0.35, ease: "back.out(3)" });
  }

  function setHud(game, progress) {
    const goal = progress || game.goal;
    const values = [
      [els.level, game.level + " / 4"],
      [els.moves, String(game.moves_left)],
      [els.goal, goalText(goal)],
      [els.score, fmt(goal.type === "score" ? goal.value : game.score)],
    ];
    values.forEach(([el, text]) => {
      if (el.textContent !== text) { el.textContent = text; pop(el); }
    });
    els.moves.classList.toggle("danger", game.status === "playing" && game.moves_left > 0 && game.moves_left <= 5);
    if (window.Mascots && game.status === "playing" && game.moves_left === 5) Mascots.onLowMoves();
  }

  /* Live progress while steps animate; the server's numbers replace it at the end. */
  function advance(progress, game, step) {
    game.score += step.points;
    if (progress.type === "score") progress.value += step.points;
    else if (progress.type === "glaze") progress.value += step.glaze_cleared.length;
    else step.cleared.forEach((x) => { if (x.color in progress.values) progress.values[x.color]++; });
  }

  function renderCrumbs() {
    const found = new Map(S.profile.breadcrumbs.map((b) => [b.position, b]));
    document.querySelectorAll(".crumb").forEach((btn) => {
      const pos = Number(btn.dataset.pos);
      const crumb = found.get(pos);
      btn.classList.toggle("found", !!crumb);
      btn.setAttribute("aria-label", crumb
        ? "Breadcrumb " + (pos + 1) + ", MD5 " + crumb.md5 + ". Tap to copy."
        : "Breadcrumb " + (pos + 1) + ", not found yet");
    });
  }

  function onCrumbTap(e) {
    const pos = Number(e.currentTarget.dataset.pos);
    const crumb = S.profile.breadcrumbs.find((b) => b.position === pos);
    if (!crumb) { toast("Win level " + (pos + 1) + " to find this breadcrumb."); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(crumb.md5).catch(() => {});
    toast("Breadcrumb " + (pos + 1) + " MD5: " + crumb.md5, 4);
  }

  // ---------- cascade animation ----------
  function playEffects(step) {
    let strength = step.cleared.length >= 10 ? 1 : 0;
    step.effects.forEach((e) => {
      Sound.special(e.kind);
      if (e.kind === "row") FX.beam(e.r, e.c, true);
      else if (e.kind === "col") FX.beam(e.r, e.c, false);
      else if (e.kind === "bomb") { FX.ring(e.r, e.c); strength = Math.max(strength, 1.5); }
      else if (e.kind === "rainbow" || e.kind === "all") {
        const targets = step.cleared.filter((x) => e.kind === "all" || x.color === e.color);
        FX.rainbow(e.r, e.c, targets);
        strength = Math.max(strength, e.kind === "all" ? 2.5 : 1.5);
      }
    });
    if (strength) FX.shake(strength);
  }

  function clearPieces(step) {
    const tl = gsap.timeline();
    step.cleared.forEach((x, i) => {
      const entry = S.pieces.get(x.id);
      if (!entry) return;
      FX.burst(x.r, x.c, x.color, step.cleared.length > 20 ? 3 : 6);
      gsap.killTweensOf([entry.sprite, entry.wob, entry.sprite.querySelector("svg")]);
      S.pieces.delete(x.id);
      if (FX.reduced) { entry.el.remove(); return; }
      tl.to(entry.sprite, { scale: 0, rotation: i % 2 ? 90 : -90, opacity: 0, duration: 0.22, ease: "back.in(2)",
        onComplete: () => entry.el.remove() }, Math.min(i * 0.01, 0.12));
    });
    Sound.crunch(step.cleared.length);
    return tl;
  }

  function floatPoints(step) {
    if (!step.cleared.length) return;
    const r = step.cleared.reduce((s, x) => s + x.r, 0) / step.cleared.length;
    const c = step.cleared.reduce((s, x) => s + x.c, 0) / step.cleared.length;
    FX.floatText("+" + fmt(step.points), Math.min(Math.max(r, 0.5), 7), Math.min(Math.max(c, 1), 6), "points");
    if (step.combo >= 2) {
      FX.floatText("Combo x" + step.combo, 3.5, 3.5, "combo");
      Sound.combo(step.combo);
      if (step.combo >= 3) FX.loveBurst(r, c);
      announce("Combo times " + step.combo);
    }
    if (window.Mascots) Mascots.onMatch(step.combo);
  }

  function popCreated(step) {
    const byId = new Map();
    step.board.pieces.forEach((row) => row.forEach((p) => { if (p) byId.set(p.id, p); }));
    step.created.forEach((x) => {
      const p = byId.get(x.id);
      if (!p) return;  // already used up later in the same step
      const entry = makePiece(p, x.r, x.c);
      if (!FX.reduced) gsap.from(entry.sprite, { scale: 0, rotation: -120, duration: 0.4, ease: "back.out(2.5)" });
    });
  }

  async function playSteps(reply, before) {
    const game = Object.assign({}, before);
    const progress = JSON.parse(JSON.stringify(before.goal));
    game.moves_left = reply.game.moves_left;
    setHud(game, progress);
    for (const step of reply.steps) {
      playEffects(step);
      await done(clearPieces(step));
      renderLayers(step.board, true);
      floatPoints(step);
      advance(progress, game, step);
      setHud(game, progress);
      popCreated(step);
      await wait(step.created.length ? 0.18 : 0.04);
      await done(syncBoard(step.board));
    }
  }

  // ---------- swapping ----------
  function swapTween(ea, eb, back) {
    const tl = gsap.timeline();
    if (FX.reduced) {
      if (!back) { placeEl(ea.el, eb.r, eb.c); placeEl(eb.el, ea.r, ea.c); }
      return tl;
    }
    const horizontal = ea.r === eb.r;
    const stretch = horizontal ? { scaleX: 1.25, scaleY: 0.8 } : { scaleX: 0.8, scaleY: 1.25 };
    const to = (e, f) => ({ x: f.c * cell(), y: f.r * cell() });
    const half = (e, f) => ({ x: (e.c + (f.c - e.c) * 0.45) * cell(), y: (e.r + (f.r - e.r) * 0.45) * cell() });
    tl.to([ea.sprite, eb.sprite], Object.assign({ duration: 0.08, ease: "power2.out" }, stretch), 0);
    if (back) {
      tl.to(ea.el, Object.assign({ duration: 0.12, ease: "power2.out" }, half(ea, eb)), 0.04)
        .to(eb.el, Object.assign({ duration: 0.12, ease: "power2.out" }, half(eb, ea)), 0.04)
        .to(ea.el, Object.assign({ duration: 0.22, ease: "elastic.out(1, 0.4)" }, to(ea, ea)), 0.17)
        .to(eb.el, Object.assign({ duration: 0.22, ease: "elastic.out(1, 0.4)" }, to(eb, eb)), 0.17);
    } else {
      tl.to(ea.el, Object.assign({ duration: 0.18, ease: "power2.inOut" }, to(ea, eb)), 0.03)
        .to(eb.el, Object.assign({ duration: 0.18, ease: "power2.inOut" }, to(eb, ea)), 0.03);
    }
    tl.to([ea.sprite, eb.sprite], { scaleX: 1, scaleY: 1, duration: 0.3, ease: "elastic.out(1, 0.45)" }, back ? 0.3 : 0.2);
    return tl;
  }

  function entryAt(r, c) {
    for (const e of S.pieces.values()) if (e.r === r && e.c === c) return e;
    return null;
  }

  async function trySwap(a, b) {
    if (S.busy || !S.game || S.game.status !== "playing") return;
    if (!inBounds(b.r, b.c) || Math.abs(a.r - b.r) + Math.abs(a.c - b.c) !== 1) return;
    const ea = entryAt(a.r, a.c), eb = entryAt(b.r, b.c);
    if (!ea || !eb) { Sound.invalid(); return; }
    S.busy = true;
    clearSelection();
    const before = S.game;
    const { status, data } = await api("/api/swap", { a: [a.r, a.c], b: [b.r, b.c] });
    try {
      if (status === 409) { toast("Pick a level first."); openMenu(); return; }
      if (status !== 200) { toast(data.error || "That did not work."); return; }
      if (!data.valid) {
        Sound.invalid();
        announce("No match there.");
        await done(swapTween(ea, eb, true));
        return;
      }
      Sound.swap();
      await done(swapTween(ea, eb, false));
      [ea.r, ea.c, eb.r, eb.c] = [eb.r, eb.c, ea.r, ea.c];
      await playSteps(data, before);
      await afterMove(data);
    } finally {
      S.busy = false;
    }
  }

  // ---------- aftermath of a move ----------
  async function afterMove(data) {
    const game = data.game;
    S.game = game;
    S.profile = data.profile;
    renderLayers(game.board, false);
    setHud(game);
    renderCrumbs();
    if (data.spread) {
      const { from, to } = data.spread;
      const el = document.createElement("div");
      el.className = "blocker choco spreading";
      el.innerHTML = '<div class="sprite">' + Art.choco() + "</div>";
      els.blockers.appendChild(el);
      const fromPos = { x: from[1] * cell(), y: from[0] * cell() };
      placeEl(el, to[0], to[1]);
      if (!FX.reduced) {
        gsap.from(el, { x: fromPos.x, y: fromPos.y, duration: 0.3, ease: "power2.inOut" });
        gsap.from(el.firstChild, { scale: 0.2, duration: 0.45, ease: "back.out(3)" });
      }
      toast("The chocolate spread!");
      renderBlockers(game.board, false);
      Sound.special("bomb");
    }
    if (data.reshuffled) {
      toast("No moves left, the tray reshuffles.");
      renderLayers(data.reshuffled, false);
      FX.shake(1.2);
      await done(syncBoard(data.reshuffled, "shuffle"));
    }
    if (game.status === "won") {
      Sound.win();
      if (window.Mascots) Mascots.onWin();
      await wait(0.3);
      await revealCrumb(data.breadcrumb);
    } else if (game.status === "lost") {
      Sound.lose();
      if (window.Mascots) Mascots.onLoss();
      FX.shake(2);
      showResult(false, game);
    } else {
      announce("Moves left: " + game.moves_left + ". " + goalText(game.goal) + ".");
    }
  }

  // ---------- overlays ----------
  function overlay(id) { return $(id); }
  function show(el, on) { el.classList.toggle("show", !!on); }

  async function revealCrumb(crumb) {
    const reveal = overlay("reveal");
    $("slip-num").textContent = String(crumb.position + 1) + " of 4";
    $("slip-hash").textContent = crumb.md5;
    $("reveal-continue").focus();
    show(reveal, true);
    announce("Level complete. Breadcrumb " + (crumb.position + 1) + ", MD5 " + crumb.md5 + ".");
    if (FX.reduced) return;
    const tl = gsap.timeline();
    tl.fromTo("#giant", { scale: 0, rotation: -30 }, { scale: 1, rotation: 0, duration: 0.5, ease: "back.out(2)" });
    tl.to("#giant", { rotation: 8, duration: 0.09, yoyo: true, repeat: 3 }, ">0.1");
    tl.to("#giant .half.left", { xPercent: -46, rotation: -14, duration: 0.5, ease: "power3.out" }, ">0.05");
    tl.to("#giant .half.right", { xPercent: 46, rotation: 14, duration: 0.5, ease: "power3.out" }, "<");
    tl.to("#giant .half", { yPercent: 30, opacity: 0, duration: 0.4, ease: "power2.in" }, "<0.45");
    tl.to("#slip", { opacity: 1, y: -8, duration: 0.3 }, "<0.1");
    tl.to("#reveal-continue", { opacity: 1, duration: 0.2 }, "<");
    await done(tl);
  }

  function closeReveal() {
    show(overlay("reveal"), false);
    gsap.set(["#giant", "#giant .half", "#slip", "#reveal-continue"], { clearProps: "all" });
    openMenu();
  }

  function showResult(won, game) {
    $("result-title").textContent = won ? "Sweet victory" : "Out of moves";
    $("result-text").textContent = won
      ? "Level " + game.level + " cleared with " + fmt(game.score) + " points."
      : "The tray cooled down at " + goalText(game.goal) + " with " + fmt(game.score) + " points. Try a different recipe.";
    show(overlay("result"), true);
    $("retry-btn").focus();
  }

  async function startLevel(level) {
    const { status, data } = await api("/api/start", { level });
    if (status !== 200 || !data.game) {
      toast(status === 403 ? "That level is still locked." : (data.error || "Could not start."));
      return;
    }
    S.game = data.game;
    S.profile = data.profile;
    hideAll();
    clearSelection();
    resetBoardDom();
    renderLayers(S.game.board, false);
    setHud(S.game);
    renderCrumbs();
    await done(syncBoard(S.game.board, "intro"));
    const rect = els.board.getBoundingClientRect();
    FX.sprinkles(rect.left + rect.width / 2, rect.top + 24);
    announce("Level " + level + ", " + LEVEL_INFO[level].name + ". " + LEVEL_INFO[level].desc);
  }

  function resetBoardDom() {
    S.pieces.forEach((e) => { gsap.killTweensOf([e.el, e.sprite, e.wob, e.sprite.querySelector("svg")]); e.el.remove(); });
    S.pieces.clear();
    S.blockers.forEach((el) => el.remove());
    S.blockers.clear();
    els.tiles.querySelectorAll(".glaze").forEach((g) => g.remove());
    S.glaze.clear();
  }

  function hideAll() {
    ["intro", "menu", "result", "reveal", "vault"].forEach((id) => show(overlay(id), false));
  }

  function buildMenu() {
    const list = $("level-list");
    list.innerHTML = "";
    const crumbs = new Map(S.profile.breadcrumbs.map((b) => [b.position, b]));
    for (let lv = 1; lv <= 4; lv++) {
      const info = LEVEL_INFO[lv];
      const li = document.createElement("li");
      const unlocked = S.profile.unlocked.indexOf(lv) !== -1;
      const done = crumbs.has(lv - 1);
      li.innerHTML = '<button class="level-card' + (done ? " done" : "") + '" type="button" ' +
        (unlocked ? "" : "disabled") + ">" +
        '<span class="num">' + lv + "</span>" +
        '<span><span class="title">' + info.name + (done ? " &#10003;" : "") + "</span>" +
        '<span class="desc">' + info.desc + "</span></span>" +
        '<span class="badge">' + (unlocked ? (done ? "&#128077;" : "&#127850;") : "&#128274;") + "</span></button>";
      li.querySelector("button").addEventListener("click", () => startLevel(lv));
      list.appendChild(li);
    }
    $("vault-btn").disabled = S.profile.breadcrumbs.length < 4;
    $("restart-btn").hidden = !S.game;
    $("close-menu").hidden = !S.game;
  }

  function openMenu() {
    buildMenu();
    show(overlay("menu"), true);
    $("vault-btn").focus();
    announce("Menu. Levels unlocked: " + S.profile.unlocked.join(", ") + ".");
  }

  // ---------- vault ----------
  function buildVaultCrumbs() {
    const ul = $("vault-crumbs");
    ul.innerHTML = "";
    for (let pos = 0; pos < 4; pos++) {
      const crumb = S.profile.breadcrumbs.find((b) => b.position === pos);
      const li = document.createElement("li");
      li.innerHTML = crumb
        ? '<span class="pos">crumb ' + (pos + 1) + "</span><code>" + crumb.md5 + "</code>"
        : '<span class="pos">crumb ' + (pos + 1) + "</span><code>not found yet</code>";
      ul.appendChild(li);
    }
  }

  function openVault() {
    if (S.profile.breadcrumbs.length < 4) {
      toast("The vault needs all four breadcrumbs first.");
      return;
    }
    buildVaultCrumbs();
    $("vault-msg").textContent = "";
    $("vault-msg").className = "";
    $("vault-prize").hidden = true;
    show(overlay("vault"), true);
    $("password").focus();
    gsap.set("#door", { rotationY: 0, opacity: 1 });
  }

  async function submitVault(e) {
    e.preventDefault();
    const password = $("password").value.trim();
    if (!password) return;
    $("vault-msg").textContent = "The wheel turns...";
    $("vault-msg").className = "";
    const wheel = $("wheel");
    if (!FX.reduced) gsap.to(wheel, { rotation: "+=720", duration: 0.7, ease: "power2.inOut" });
    const { status, data } = await api("/vault", { password });
    const msg = $("vault-msg");
    if (status === 429) {
      msg.textContent = "Too many tries. The vault cools down for a minute.";
      msg.className = "bad";
      Sound.invalid();
      return;
    }
    if (status !== 200 || !data.ok) {
      msg.textContent = status === 403 ? "Wrong recipe. The door stays shut." : (data.error || "Error.");
      msg.className = "bad";
      Sound.invalid();
      FX.shake(1.4);
      return;
    }
    msg.textContent = "The door swings open!";
    msg.className = "";
    $("prize-text").textContent = atob(data.flag_b64);
    $("vault-prize").hidden = false;
    Sound.vault();
    announce("Vault open. The flag is shown on screen.");
    if (!FX.reduced) {
      gsap.timeline()
        .to("#door", { rotationY: 95, x: 40, duration: 0.9, ease: "power3.inOut" })
        .to("#vault-inside span", { scale: 1.6, duration: 0.5, ease: "back.out(3)" }, "<0.4");
      const door = $("door").getBoundingClientRect();
      FX.confetti(door.left + door.width / 2 - window.scrollX, door.top - window.scrollY);
    }
  }

  // ---------- input ----------
  function clearSelection() {
    S.pieces.forEach((e) => e.el.classList.remove("selected"));
    if (S.selTween) { S.selTween.kill(); S.selTween = null; }
    if (S.selWob) { gsap.set(S.selWob, { rotation: 0 }); S.selWob = null; }
    S.selected = null;
    els.cursor.classList.remove("grabbed");
  }

  function select(r, c) {
    clearSelection();
    S.selected = { r, c };
    const e = entryAt(r, c);
    if (e) {
      e.el.classList.add("selected");
      S.selWob = e.wob;
      if (!FX.reduced) S.selTween = gsap.to(e.wob, {
        rotation: 8, duration: 0.16, ease: "sine.inOut", yoyo: true, repeat: -1,
      });
    }
    els.cursor.classList.add("grabbed");
    moveCursor(r, c);
  }

  function tapCell(r, c) {
    if (S.busy || !S.game || S.game.status !== "playing") return;
    if (!entryAt(r, c)) { Sound.invalid(); return; }
    if (S.selected && (S.selected.r !== r || S.selected.c !== c)) {
      trySwap(S.selected, { r, c });
    } else if (S.selected) {
      clearSelection();
    } else {
      select(r, c);
    }
  }

  function cellFromEvent(e) {
    const rect = els.board.getBoundingClientRect();
    const c = Math.floor((e.clientX - rect.left) / cell());
    const r = Math.floor((e.clientY - rect.top) / cell());
    return inBounds(r, c) ? { r, c } : null;
  }

  function moveCursor(r, c) {
    S.cursor = { r, c };
    placeEl(els.cursor, r, c);
  }

  els.board.addEventListener("pointerdown", (e) => {
    els.board.classList.add("keyboard");
    const pos = cellFromEvent(e);
    if (!pos) return;
    Sound.unlock();
    const entry = entryAt(pos.r, pos.c);
    if (!entry) { Sound.invalid(); return; }
    S.gesture = { from: pos, entry, moved: false, pointerId: e.pointerId };
    e.preventDefault();
  });

  els.board.addEventListener("pointermove", (e) => {
    if (!S.gesture || S.gesture.moved || e.pointerId !== S.gesture.pointerId) return;
    const pos = cellFromEvent(e);
    if (!pos) return;
    const d = Math.abs(pos.r - S.gesture.from.r) + Math.abs(pos.c - S.gesture.from.c);
    if (d === 0) return;
    S.gesture.moved = true;
    if (d === 1) trySwap(S.gesture.from, pos);
    else Sound.invalid();
  });

  const endGesture = () => {
    if (S.gesture && !S.gesture.moved) tapCell(S.gesture.from.r, S.gesture.from.c);
    S.gesture = null;
  };
  els.board.addEventListener("pointerup", endGesture);
  els.board.addEventListener("pointercancel", () => { S.gesture = null; });

  els.board.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Enter"].indexOf(e.key) === -1) return;
    e.preventDefault();
    els.board.classList.add("keyboard");
    Sound.unlock();
    const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (step) {
      const nr = S.cursor.r + step[0], nc = S.cursor.c + step[1];
      if (inBounds(nr, nc)) moveCursor(nr, nc);
      if (S.selected && inBounds(nr, nc)) {
        trySwap(S.selected, { r: nr, c: nc });   // swipe-style: swap toward the arrow
      }
      return;
    }
    if (e.key === " " || e.key === "Enter") tapCell(S.cursor.r, S.cursor.c);
  });

  els.board.addEventListener("blur", () => els.board.classList.remove("keyboard"));

  // ---------- boot and wiring ----------
  function wire() {
    $("start-btn").addEventListener("click", async () => {
      Sound.unlock();
      const stopRain = FX.startRain && FX.startRain();
      show(overlay("intro"), false);
      if (stopRain) stopRain();
      const { data } = await api("/api/state");
      S.profile = data.profile || S.profile;
      if (data.game) { S.game = data.game; }
      openMenu();
    });
    $("menu-btn").addEventListener("click", openMenu);
    $("close-menu").addEventListener("click", hideAll);
    $("restart-btn").addEventListener("click", () => startLevel(S.game ? S.game.level : 1));
    $("vault-btn").addEventListener("click", openVault);
    $("vault-close").addEventListener("click", () => { show(overlay("vault"), false); openMenu(); });
    $("vault-form").addEventListener("submit", submitVault);
    $("reveal-continue").addEventListener("click", closeReveal);
    $("retry-btn").addEventListener("click", () => { show(overlay("result"), false); startLevel(S.game.level); });
    $("result-menu").addEventListener("click", () => { show(overlay("result"), false); openMenu(); });
    document.querySelectorAll(".crumb").forEach((b) => b.addEventListener("click", onCrumbTap));

    const muteBtn = $("mute-btn");
    muteBtn.textContent = Sound.muted ? "\uD83D\uDD07" : "\uD83D\uDD0A";
    muteBtn.setAttribute("aria-pressed", String(Sound.muted));
    muteBtn.addEventListener("click", () => {
      Sound.unlock();
      Sound.setMuted(!Sound.muted);
      muteBtn.textContent = Sound.muted ? "\uD83D\uDD07" : "\uD83D\uDD0A";
      muteBtn.setAttribute("aria-pressed", String(Sound.muted));
    });
    const vol = $("volume");
    vol.value = String(Math.round(Sound.volume * 100));
    vol.addEventListener("input", () => { Sound.unlock(); Sound.setVolume(vol.value / 100); });

    window.addEventListener("resize", layout);
    window.addEventListener("keydown", (e) => { if (e.key === "Escape") hideAll(); });
  }

  // ---------- ambient cuteness (skipped entirely for reduced motion) ----------
  function startAmbience() {
    if (FX.reduced) return;
    // Blink: a few random faces squint shut for a moment.
    setInterval(() => {
      const eyes = Array.prototype.slice.call(
        document.querySelectorAll("#pieces .face .eyes, #blockers .face .eyes"));
      const count = Math.min(1 + Math.floor(Math.random() * 3), eyes.length);
      for (let k = 0; k < count; k++) {
        const el = eyes.splice(Math.floor(Math.random() * eyes.length), 1)[0];
        gsap.to(el, { scaleY: 0.08, transformOrigin: "50% 50%", duration: 0.07,
          yoyo: true, repeat: 1, ease: "power1.inOut" });
      }
    }, 1900);
    // Happy hop: one random cookie jumps with a twinkle.
    setInterval(() => {
      const entries = Array.from(S.pieces.values());
      if (!entries.length || S.busy) return;
      const e = entries[Math.floor(Math.random() * entries.length)];
      gsap.timeline()
        .to(e.wob, { y: -7, rotation: Math.random() * 12 - 6, duration: 0.16, ease: "power2.out" })
        .to(e.wob, { y: 0, rotation: 0, duration: 0.45, ease: "elastic.out(1, 0.4)" });
      FX.sparkleAt(e.r, e.c, "#c8e6c9");
    }, 4200);
    // Glaze shimmer: a random frosted tile catches the light.
    setInterval(() => {
      const keys = Array.from(S.glaze);
      if (!keys.length) return;
      const [r, c] = keys[Math.floor(Math.random() * keys.length)].split(",").map(Number);
      FX.sparkleAt(r, c, "#ffffff");
    }, 2600);
  }

  async function boot() {
    Art.installDefs();
    buildTiles();
    FX.init({ board: els.board, fx: $("fx"), confetti: $("confetti"), rain: $("rain") });
    FX.cell = els.board.clientWidth / SIZE || 40;
    wire();
    const { data } = await api("/api/state");
    if (data && data.profile) {
      S.profile = data.profile;
      if (data.game) S.game = data.game;
    }
    renderCrumbs();
    if (window.Mascots) Mascots.wave();
    moveCursor(3, 3);
    startAmbience();
    if (S.game) {   // returning mid-session: restore the tray without the intro
      hideAll();
      renderLayers(S.game.board, false);
      setHud(S.game);
      syncBoard(S.game.board, "fall");
    }
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
