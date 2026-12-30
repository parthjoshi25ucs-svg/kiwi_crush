/* Kiwi slice mascot for Sugar Crumbs.
   Idle bob, arm sway, blinking, event reactions (wave, cheer, panic, sad).
   All animations are transform/opacity-only and silently skipped for
   prefers-reduced-motion. */
(function () {
  "use strict";

  const motionOK = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const svg    = document.getElementById("kiwi-svg");
  const bubEl  = document.getElementById("kiwi-bubble");
  const armL   = svg && svg.querySelector(".kiwi-arm-l");
  const armR   = svg && svg.querySelector(".kiwi-arm-r");
  const eyes   = svg && svg.querySelector(".kiwi-eyes");
  const mouth  = svg && svg.querySelector(".kiwi-mouth");

  if (!svg) { window.Mascots = { onMatch() {}, onLowMoves() {}, onWin() {}, onLoss() {}, wave() {} }; return; }

  /* ---- speech bubble ---- */
  function say(text, duration) {
    if (!bubEl) return;
    bubEl.textContent = text;
    gsap.killTweensOf(bubEl);
    gsap.timeline()
      .to(bubEl, { opacity: 1, y: -6, duration: 0.25, ease: "back.out(2)" })
      .to(bubEl, { opacity: 0, y: -14, duration: 0.3, delay: duration || 2 });
  }

  if (!motionOK) {
    window.Mascots = {
      onMatch(c) { if (c >= 2) say(c >= 3 ? "Combo × " + c + "! 🥝" : "Sweet!", 1.8); },
      onLowMoves() { say("Hurry! ⏰", 2); },
      onWin()      { say("Winner! 🥝", 3); },
      onLoss()     { say("So close…", 3); },
      wave()       { say("Hi! 🥝", 2); },
    };
    return;
  }

  /* ---- idle animations ---- */
  // Gentle body bob
  gsap.to(svg, {
    y: -7, duration: 1.8, ease: "sine.inOut", yoyo: true, repeat: -1, delay: 0.4,
  });

  // Arm sway
  if (armL) gsap.to(armL, { rotation:  11, duration: 2.0, ease: "sine.inOut", yoyo: true, repeat: -1 });
  if (armR) gsap.to(armR, { rotation: -11, duration: 2.2, ease: "sine.inOut", yoyo: true, repeat: -1, delay: 0.4 });

  // Blink
  (function blink() {
    if (eyes) {
      gsap.timeline()
        .to(eyes, { scaleY: 0.08, transformOrigin: "50% 50%", duration: 0.07 })
        .to(eyes, { scaleY: 1, duration: 0.09 });
    }
    setTimeout(blink, 2400 + Math.random() * 2200);
  })();

  /* ---- reactions ---- */
  function wave() {
    if (!armR) return;
    gsap.killTweensOf(armR);
    gsap.timeline({ onComplete: () => gsap.to(armR, { rotation: -11, duration: 2.2, ease: "sine.inOut", yoyo: true, repeat: -1, delay: 0.4 }) })
      .to(armR, { rotation: -38, duration: 0.14, ease: "power2.out" })
      .to(armR, { rotation:  -8, duration: 0.14, ease: "power2.in" })
      .to(armR, { rotation: -40, duration: 0.13, ease: "power2.out" })
      .to(armR, { rotation:  -6, duration: 0.14, ease: "power2.in" })
      .to(armR, { rotation: -34, duration: 0.12, ease: "power2.out" })
      .to(armR, { rotation: -11, duration: 0.22, ease: "power2.in" });
  }

  function bounce(str) {
    str = str || 1;
    gsap.killTweensOf(svg);
    gsap.timeline({ onComplete: () => gsap.to(svg, { y: -7, duration: 1.8, ease: "sine.inOut", yoyo: true, repeat: -1 }) })
      .to(svg, { y: -16 * str, duration: 0.18, ease: "power2.out" })
      .to(svg, { y:  3,         duration: 0.26, ease: "bounce.out" })
      .to(svg, { y:  0,         duration: 0.14 });
  }

  // Spin on cheer
  function cheer() {
    wave(); bounce(1.5);
    gsap.to(svg, { rotation: 10, duration: 0.1, yoyo: true, repeat: 5,
      onComplete: () => gsap.set(svg, { rotation: 0 }) });
    if (mouth) {
      gsap.to(mouth, { attr: { d: "M68 94 Q80 108 92 94" }, duration: 0.2 });
      setTimeout(() => gsap.to(mouth, { attr: { d: "M70 97 Q80 106 90 97" }, duration: 0.3 }), 2800);
    }
  }

  function sad() {
    if (mouth) {
      gsap.to(mouth, { attr: { d: "M70 103 Q80 97 90 103" }, duration: 0.3 });
      setTimeout(() => gsap.to(mouth, { attr: { d: "M70 97 Q80 106 90 97" }, duration: 0.5 }), 3200);
    }
    if (armL) {
      gsap.killTweensOf(armL);
      gsap.timeline({ onComplete: () => gsap.to(armL, { rotation: 11, duration: 2, ease: "sine.inOut", yoyo: true, repeat: -1 }) })
        .to(armL, { rotation: 26, duration: 0.25 })
        .to(armL, { rotation: 18, duration: 0.4, yoyo: true, repeat: 3 });
    }
  }

  function panic() {
    gsap.killTweensOf(svg);
    gsap.to(svg, { rotation: 7, duration: 0.1, ease: "sine.inOut", yoyo: true, repeat: 10,
      onComplete: () => { gsap.set(svg, { rotation: 0 }); gsap.to(svg, { y: -7, duration: 1.8, ease: "sine.inOut", yoyo: true, repeat: -1 }); },
    });
  }

  /* ---- quips (all words safe — none match the vault words) ---- */
  const Q_MATCH   = ["Juicy! 🥝", "Smooth move!", "Green power!", "Zesty!", "Slice it up!", "Oh yes~"];
  const Q_COMBO   = ["Mega combo! 🥝", "So zesty!!", "Kiwi vibes!", "Unstoppable!"];
  const Q_LOW     = ["Hurry up! ⏰", "Almost done!", "Quick quick!", "Go go! 🥝"];
  const Q_WIN     = ["Slice of glory! 🥝", "Winner! 🌿", "Green dream!", "Juicy win!"];
  const Q_LOSS    = ["Ohh nooo…", "Next time 🥝", "So close~", "Keep going!"];
  const rand = arr => arr[Math.floor(Math.random() * arr.length)];

  /* ---- public API ---- */
  window.Mascots = {
    onMatch(combo) {
      if (combo >= 3) {
        cheer();
        say("COMBO ×" + combo + "! 🥝", 2.4);
      } else if (combo === 2) {
        bounce(0.9);
        if (Math.random() < 0.6) say(rand(Q_MATCH), 1.8);
      } else if (Math.random() < 0.22) {
        say(rand(Q_MATCH), 1.5);
      }
    },
    onLowMoves() { panic(); say(rand(Q_LOW), 2.2); },
    onWin()      { cheer(); say(rand(Q_WIN),  3); },
    onLoss()     { sad();   say(rand(Q_LOSS), 3); },
    wave()       { wave();  say("Hi! 🥝", 2); },
  };
})();
