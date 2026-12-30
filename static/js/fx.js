/* Visual effects. Every particle comes from a fixed-size pool and only transforms and
   opacity are animated. With prefers-reduced-motion, decorative effects are skipped. */
(function () {
  "use strict";

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  class Pool {
    constructor(container, className, size, setup) {
      this.items = [];
      this.i = 0;
      for (let k = 0; k < size; k++) {
        const el = document.createElement("div");
        el.className = className;
        if (setup) setup(el, k);
        container.appendChild(el);
        gsap.set(el, { opacity: 0 });
        this.items.push(el);
      }
    }
    next() {
      const el = this.items[this.i];
      this.i = (this.i + 1) % this.items.length;
      gsap.killTweensOf(el);
      return el;
    }
  }

  const FX = {
    reduced: motionQuery.matches,
    cell: 40,
    pools: {},

    init({ board, fx, confetti, rain }) {
      this.board = board;
      this.fx = fx;
      motionQuery.addEventListener("change", (e) => { this.reduced = e.matches; });
      this.pools.crumb = new Pool(fx, "crumb-bit", 96);
      this.pools.beam = new Pool(fx, "beam", 6);
      this.pools.ring = new Pool(fx, "ring", 4);
      this.pools.text = new Pool(fx, "float-text", 6);
      this.pools.confetti = new Pool(confetti, "confetti-bit", 80);
      this.pools.rain = new Pool(rain, "rain-cookie", 24, (el, k) => {
        const kinds = Object.keys(Art.COLORS);
        el.innerHTML = Art.cookie(kinds[k % kinds.length], null);
      });
    },

    dur(seconds) { return this.reduced ? 0 : seconds; },
    center(r, c) { return { x: (c + 0.5) * this.cell, y: (r + 0.5) * this.cell }; },

    /* Crumbs fly out of a cleared cookie and fall with gravity. */
    burst(r, c, color, count = 6) {
      if (this.reduced) return;
      const { x, y } = this.center(r, c);
      const tint = Art.crumbColor(color);
      for (let k = 0; k < count; k++) {
        const el = this.pools.crumb.next();
        const angle = Math.random() * Math.PI * 2;
        const dist = this.cell * (0.4 + Math.random() * 0.8);
        const size = 0.6 + Math.random() * 0.9;
        el.style.background = k % 3 === 0 ? "#fff3d6" : tint;
        gsap.set(el, { x: x - 4, y: y - 4, scale: size, rotation: Math.random() * 360, opacity: 1 });
        gsap.to(el, { x: x + Math.cos(angle) * dist, duration: 0.55, ease: "power2.out" });
        gsap.to(el, {
          y: y + Math.sin(angle) * dist * 0.6 + this.cell * 0.7,
          rotation: "+=" + (Math.random() * 360 - 180),
          opacity: 0, duration: 0.6, ease: "power1.in",
        });
      }
    },

    /* Striped cookie: a bright beam sweeps across the row or column. */
    beam(r, c, horizontal) {
      if (this.reduced) return;
      const el = this.pools.beam.next();
      const size = this.cell * 8;
      const thick = this.cell * 0.7;
      const { x, y } = this.center(r, c);
      el.style.width = (horizontal ? size : thick) + "px";
      el.style.height = (horizontal ? thick : size) + "px";
      el.style.background = horizontal
        ? "linear-gradient(90deg, transparent, #c8e6c9 30%, #fff 50%, #c8e6c9 70%, transparent)"
        : "linear-gradient(180deg, transparent, #c8e6c9 30%, #fff 50%, #c8e6c9 70%, transparent)";
      gsap.set(el, horizontal
        ? { x: 0, y: y - thick / 2, scaleX: 0, scaleY: 1, transformOrigin: `${x}px 50%`, opacity: 1 }
        : { x: x - thick / 2, y: 0, scaleY: 0, scaleX: 1, transformOrigin: `50% ${y}px`, opacity: 1 });
      const grow = horizontal ? { scaleX: 1 } : { scaleY: 1 };
      const fade = horizontal ? { scaleY: 0.1 } : { scaleX: 0.1 };
      gsap.timeline()
        .to(el, Object.assign(grow, { duration: 0.18, ease: "power3.out" }))
        .to(el, Object.assign(fade, { opacity: 0, duration: 0.25 }));
    },

    /* Stuffed cookie: an expanding ring over the 3x3 area. */
    ring(r, c) {
      if (this.reduced) return;
      const el = this.pools.ring.next();
      const size = this.cell * 3;
      const { x, y } = this.center(r, c);
      el.style.width = el.style.height = size + "px";
      gsap.set(el, { x: x - size / 2, y: y - size / 2, scale: 0.2, opacity: 1 });
      gsap.to(el, { scale: 1.15, opacity: 0, duration: 0.45, ease: "power2.out" });
    },

    /* Rainbow cookie: sparks shoot from the rainbow to every cookie of the chosen type. */
    rainbow(r, c, targets) {
      if (this.reduced) return;
      const from = this.center(r, c);
      targets.slice(0, 24).forEach((t, k) => {
        const el = this.pools.crumb.next();
        const to = this.center(t.r, t.c);
        el.style.background = ["#ff6b8b", "#ffd35c", "#7fd16a", "#5cc2ff", "#b27cff"][k % 5];
        gsap.set(el, { x: from.x - 4, y: from.y - 4, scale: 1.4, opacity: 1, rotation: 0 });
        gsap.to(el, { x: to.x - 4, y: to.y - 4, scale: 0.6, duration: 0.3, delay: k * 0.012, ease: "power2.in" });
        gsap.to(el, { opacity: 0, duration: 0.15, delay: 0.3 + k * 0.012 });
      });
    },

    shake(strength = 1) {
      if (this.reduced) return;
      const amp = 4 * strength;
      gsap.timeline()
        .to(this.board, { x: -amp, y: amp * 0.5, duration: 0.04 })
        .to(this.board, { x: amp, y: -amp * 0.5, duration: 0.05 })
        .to(this.board, { x: -amp * 0.6, y: 0, duration: 0.05 })
        .to(this.board, { x: 0, y: 0, duration: 0.08, ease: "power2.out" });
    },

    floatText(text, r, c, kind) {
      const el = this.pools.text.next();
      el.className = "float-text " + kind;
      el.textContent = text;
      const { x, y } = this.center(r, c);
      gsap.set(el, { x, y, xPercent: -50, yPercent: -50, scale: kind === "combo" ? 0.3 : 1, opacity: 1, rotation: 0 });
      if (this.reduced) {
        gsap.to(el, { opacity: 0, duration: 0.2, delay: 0.7 });
        return;
      }
      if (kind === "combo") {
        gsap.timeline()
          .to(el, { scale: 1.15, rotation: -4, duration: 0.25, ease: "back.out(3)" })
          .to(el, { scale: 1, rotation: 0, duration: 0.15 })
          .to(el, { y: y - this.cell, opacity: 0, duration: 0.5, delay: 0.35, ease: "power1.in" });
      } else {
        gsap.to(el, { y: y - this.cell * 0.8, opacity: 0, duration: 0.8, ease: "power1.out" });
      }
    },

    /* Confetti for the vault, fired from the door position. */
    confetti(originX, originY) {
      if (this.reduced) return;
      const colors = ["#a5d6a7", "#66bb6a", "#ccff90", "#1b5e20", "#c8e6c9", "#f0faf0", "#c62828"];
      this.pools.confetti.items.forEach((_, k) => {
        const el = this.pools.confetti.next();
        el.style.background = colors[k % colors.length];
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
        const speed = 220 + Math.random() * 380;
        gsap.set(el, { x: originX, y: originY, rotation: 0, scale: 0.7 + Math.random() * 0.8, opacity: 1 });
        gsap.to(el, {
          x: originX + Math.cos(angle) * speed,
          duration: 1.8 + Math.random(), ease: "power2.out",
        });
        gsap.to(el, {
          keyframes: [
            { y: originY + Math.sin(angle) * speed, duration: 0.6, ease: "power2.out" },
            { y: window.innerHeight + 40, duration: 1.4 + Math.random(), ease: "power1.in" },
          ],
        });
        gsap.to(el, { rotation: Math.random() * 900 - 450, rotationX: Math.random() * 720, duration: 2.4 });
        gsap.to(el, { opacity: 0, duration: 0.4, delay: 2 + Math.random() * 0.5 });
      });
    },

    /* Intro: cookies rain down behind the title, looping until stopped. */
    startRain() {
      if (this.reduced) return () => {};
      const items = this.pools.rain.items;
      const tweens = items.map((el, k) => {
        const w = window.innerWidth;
        const size = 34 + Math.random() * 40;
        el.style.width = el.style.height = size + "px";
        gsap.set(el, { x: Math.random() * (w - size), y: -size - Math.random() * window.innerHeight, opacity: 1,
          rotation: Math.random() * 360 });
        return gsap.to(el, {
          y: window.innerHeight + size,
          rotation: "+=" + (Math.random() > 0.5 ? 240 : -240),
          duration: 2.6 + Math.random() * 2.2,
          ease: "none",
          repeat: -1,
          delay: k * 0.09,
          onRepeat() { gsap.set(el, { x: Math.random() * (window.innerWidth - size) }); },
        });
      });
      return () => tweens.forEach((t) => t.kill());
    },

    /* One white-ish twinkle at a cell: pops, spins, fades. */
    sparkleAt(r, c, tint) {
      if (this.reduced) return;
      const el = this.pools.crumb.next();
      const { x, y } = this.center(r, c);
      el.style.background = tint || "#e8f5e9";
      el.style.borderRadius = "50%";
      gsap.set(el, { x: x - 4, y: y - 4, scale: 0.2, rotation: 0, opacity: 1 });
      gsap.to(el, {
        keyframes: [
          { scale: 1.5, opacity: 1, duration: 0.14, ease: "back.out(3)" },
          { scale: 0.4, opacity: 0, duration: 0.3, ease: "power1.in" },
        ],
        rotation: 180, duration: 0.45,
      });
    },

    /* Big combo love: pink dots burst outward like candy hearts. */
    loveBurst(r, c) {
      if (this.reduced) return;
      const { x, y } = this.center(r, c);
      for (let k = 0; k < 10; k++) {
        const el = this.pools.crumb.next();
        el.style.background = ["#ff9db3", "#ffd1dc", "#ff6f9c"][k % 3];
        el.style.borderRadius = "50% 50% 50% 12%";
        const angle = (k / 10) * Math.PI * 2;
        const dist = this.cell * (0.8 + Math.random() * 0.7);
        gsap.set(el, { x: x - 4, y: y - 4, scale: 0.9, rotation: Math.random() * 360, opacity: 1 });
        gsap.to(el, {
          keyframes: [
            { x: x + Math.cos(angle) * dist, y: y + Math.sin(angle) * dist - this.cell * 0.4, duration: 0.4, ease: "power2.out" },
            { y: y + Math.sin(angle) * dist + this.cell * 0.8, opacity: 0, duration: 0.45, ease: "power1.in" },
          ],
          rotation: "+=140", duration: 0.85,
        });
      }
    },

    /* Sprinkle rain over the board when a level starts (uses the confetti pool). */
    sprinkles(originX, originY) {
      if (this.reduced) return;
      const colors = ["#a5d6a7", "#66bb6a", "#ccff90", "#388e3c", "#c8e6c9"];
      this.pools.confetti.items.slice(0, 40).forEach((el, k) => {
        el.style.background = colors[k % colors.length];
        const w = this.board.clientWidth;
        gsap.set(el, { x: originX - w / 2 + Math.random() * w, y: originY - 10,
          rotation: 0, scale: 0.6 + Math.random() * 0.7, opacity: 1 });
        gsap.to(el, { y: originY + 90 + Math.random() * 150,
          rotation: Math.random() * 540 - 270, duration: 0.8 + Math.random() * 0.8, ease: "power1.in" });
        gsap.to(el, { opacity: 0, duration: 0.3, delay: 0.9 + Math.random() * 0.4 });
      });
    },
  };

  window.FX = FX;
})();
