/* Original inline SVG art for Sugar Crumbs. Gradients are defined once in a hidden <svg>. */
(function () {
  "use strict";

  const COLORS = {
    chip: { base: "#e0a24e", dark: "#a8662a", crumb: "#d9963f" },
    velvet: { base: "#b3122e", dark: "#6d0618", crumb: "#c2334d" },
    matcha: { base: "#7fae3c", dark: "#4b7420", crumb: "#93c255" },
    blueberry: { base: "#7d4fc4", dark: "#4a2a85", crumb: "#9b72dd" },
    lemon: { base: "#f3cf2f", dark: "#c99a0c", crumb: "#ffe066" },
    sandwich: { base: "#f08fb4", dark: "#b8507a", crumb: "#f7b2cc" },
  };

  function radial(id, inner, outer, cx = "38%", cy = "32%") {
    return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="75%">
      <stop offset="0" stop-color="${inner}"/><stop offset="1" stop-color="${outer}"/></radialGradient>`;
  }

  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
    ${radial("g-chip", "#f7cf86", "#c27a33")}
    ${radial("g-velvet", "#e2475f", "#7a0b20")}
    ${radial("g-matcha", "#b6dc78", "#4f7d22")}
    ${radial("g-blueberry", "#b994ee", "#53309a")}
    ${radial("g-lemon", "#fff3a6", "#e0ad12")}
    ${radial("g-sandwich", "#ffd0e1", "#d9668f")}
    ${radial("g-jam", "#ff8aa8", "#b0123d", "40%", "35%")}
    ${radial("g-choco", "#7a4a2e", "#2b140b", "35%", "30%")}
    ${radial("g-mac", "#fff2f8", "#f2a7cf", "38%", "30%")}
    ${radial("g-flan", "#fff9e8", "#f3cd8f", "38%", "28%")}
    <linearGradient id="g-cara" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#eec27f"/><stop offset="1" stop-color="#9a6a2a"/></linearGradient>
    <linearGradient id="g-tin" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d7e1ea"/><stop offset=".5" stop-color="#8fa3b5"/><stop offset="1" stop-color="#5c6f80"/></linearGradient>
    <linearGradient id="g-biscuit" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f2c98b"/><stop offset="1" stop-color="#c58a46"/></linearGradient>
    <linearGradient id="g-rainbow" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ff6b8b"/><stop offset=".25" stop-color="#ffd35c"/>
      <stop offset=".5" stop-color="#7fd16a"/><stop offset=".75" stop-color="#5cc2ff"/>
      <stop offset="1" stop-color="#b27cff"/></linearGradient>
  </defs></svg>`;

  const SHINE = `<path d="M28 30 Q36 18 52 16" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round"/>`;

  const BASES = {
    // Round golden cookie with dark chips
    chip: `<circle cx="50" cy="52" r="42" fill="url(#g-chip)" stroke="#a8662a" stroke-width="3"/>
      <path d="M30 40 l7 -3 3 6 -6 4z M58 32 l8 1 -1 7 -7 -1z M44 58 l7 -2 2 7 -7 2z
               M66 56 l7 2 -2 7 -7 -2z M32 66 l6 1 -1 6 -6 -1z M52 76 l6 -1 1 5 -6 1z"
        fill="#4a2716"/>` + SHINE,
    // Deep red heart with a white drizzle
    velvet: `<path d="M50 88 C20 68 6 50 12 32 C17 16 39 12 50 29 C61 12 83 16 88 32 C94 50 80 68 50 88Z"
        fill="url(#g-velvet)" stroke="#5e0414" stroke-width="3" stroke-linejoin="round"/>
      <path d="M26 42 Q34 36 40 44 T54 44 T68 42 T76 46" fill="none" stroke="#fff4e8" stroke-width="4"
        stroke-linecap="round"/>
      <circle cx="40" cy="60" r="2.6" fill="#ffd5dc"/><circle cx="58" cy="64" r="2.2" fill="#ffd5dc"/>`,
    // Green leaf with veins
    matcha: `<path d="M50 8 C78 22 90 52 72 78 C62 92 38 92 28 78 C10 52 22 22 50 8Z"
        fill="url(#g-matcha)" stroke="#3f6a1a" stroke-width="3" stroke-linejoin="round"/>
      <path d="M50 16 V86 M50 38 L36 30 M50 38 L64 30 M50 56 L32 48 M50 56 L68 48 M50 72 L38 66 M50 72 L62 66"
        fill="none" stroke="#e9f6cf" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>`,
    // Violet five-petal flower
    blueberry: `<g fill="url(#g-blueberry)" stroke="#43237d" stroke-width="3">
        <circle cx="50" cy="24" r="19"/><circle cx="76" cy="43" r="19"/><circle cx="66" cy="74" r="19"/>
        <circle cx="34" cy="74" r="19"/><circle cx="24" cy="43" r="19"/></g>
      <circle cx="50" cy="51" r="14" fill="#f4e6ff" stroke="#43237d" stroke-width="3"/>
      <circle cx="46" cy="48" r="2.5" fill="#53309a"/><circle cx="55" cy="54" r="2.5" fill="#53309a"/>`,
    // Yellow crescent dusted with sugar
    lemon: `<path d="M64 8 A43 43 0 1 0 64 92 A35 35 0 0 1 64 8Z" fill="url(#g-lemon)"
        stroke="#b88a07" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="26" cy="40" r="2.5" fill="#fff"/><circle cx="22" cy="58" r="2" fill="#fff"/>
      <circle cx="34" cy="74" r="2.5" fill="#fff"/><circle cx="36" cy="24" r="2" fill="#fff"/>`,
    // Pink square sandwich: two biscuits around a cream layer
    sandwich: `<rect x="12" y="14" width="76" height="30" rx="12" fill="url(#g-sandwich)" stroke="#a8466e" stroke-width="3"/>
      <rect x="15" y="42" width="70" height="14" rx="6" fill="#fff6f0" stroke="#e7b9c9" stroke-width="2"/>
      <rect x="12" y="54" width="76" height="32" rx="12" fill="url(#g-sandwich)" stroke="#a8466e" stroke-width="3"/>
      <g fill="#b8507a"><circle cx="32" cy="28" r="2.5"/><circle cx="50" cy="28" r="2.5"/>
        <circle cx="68" cy="28" r="2.5"/><circle cx="32" cy="70" r="2.5"/><circle cx="50" cy="70" r="2.5"/>
        <circle cx="68" cy="70" r="2.5"/></g>`,
  };

  const OVERLAYS = {
    row: `<g class="stripes"><rect x="4" y="38" width="92" height="8" rx="4" fill="#fff" stroke="#ff5f8a" stroke-width="2"/>
      <rect x="4" y="56" width="92" height="8" rx="4" fill="#fff" stroke="#ff5f8a" stroke-width="2"/></g>`,
    col: `<g class="stripes"><rect x="38" y="4" width="8" height="92" rx="4" fill="#fff" stroke="#ff5f8a" stroke-width="2"/>
      <rect x="56" y="4" width="8" height="92" rx="4" fill="#fff" stroke="#ff5f8a" stroke-width="2"/></g>`,
    bomb: `<circle cx="50" cy="52" r="18" fill="url(#g-jam)" stroke="#fff" stroke-width="4"/>
      <circle cx="50" cy="52" r="30" fill="none" stroke="#fff3b0" stroke-width="3" stroke-dasharray="6 6"/>
      <circle cx="44" cy="46" r="4" fill="#fff" fill-opacity=".8"/>`,
  };

  const RAINBOW = `<circle cx="50" cy="50" r="42" fill="url(#g-rainbow)" stroke="#4a2c1f" stroke-width="3"/>
    <circle cx="50" cy="50" r="24" fill="#4a2716"/>
    <g stroke-width="5" stroke-linecap="round">
      <path d="M38 40 l6 3" stroke="#ff6b8b"/><path d="M56 38 l5 -4" stroke="#ffd35c"/>
      <path d="M60 56 l4 5" stroke="#7fd16a"/><path d="M40 60 l-5 3" stroke="#5cc2ff"/>
      <path d="M50 48 l0 6" stroke="#b27cff"/></g>` + SHINE;

  const TIN = `<rect x="8" y="18" width="84" height="70" rx="12" fill="url(#g-tin)" stroke="#43525f" stroke-width="3"/>
    <rect x="4" y="12" width="92" height="18" rx="8" fill="#b9c7d3" stroke="#43525f" stroke-width="3"/>
    <circle cx="50" cy="58" r="17" fill="#e0a24e" stroke="#7a4a1e" stroke-width="3"/>
    <circle cx="44" cy="54" r="3" fill="#4a2716"/><circle cx="56" cy="61" r="3" fill="#4a2716"/>
    <path d="M14 40 H86" stroke="#fff" stroke-opacity=".5" stroke-width="3"/>`;

  const CHOCO = `<path d="M10 30 Q12 10 34 12 Q50 4 66 12 Q90 10 90 34 Q98 52 88 70 Q86 92 62 88
      Q50 96 36 88 Q12 92 12 70 Q2 50 10 30Z" fill="url(#g-choco)" stroke="#1f0d06" stroke-width="3"/>
    <path d="M26 30 Q40 20 56 24" fill="none" stroke="#c48a5f" stroke-opacity=".7" stroke-width="5" stroke-linecap="round"/>
    <path d="M30 88 q2 8 6 0 M64 88 q3 9 6 0" fill="#2b140b" stroke="#1f0d06" stroke-width="2"/>`;

  /* A tiny face: blinkable eyes (group .eyes), blush, and a smile or worried frown. */
  function face(x, y, s, worried) {
    const k = (v) => v * s;
    const smile = worried
      ? `M${x - k(6)} ${y + k(9)} Q${x} ${y + k(4)} ${x + k(6)} ${y + k(9)}`
      : `M${x - k(6)} ${y + k(7)} Q${x} ${y + k(13)} ${x + k(6)} ${y + k(7)}`;
    return `<g class="face">
      <g class="eyes">
        <circle cx="${x - k(8)}" cy="${y}" r="${k(4.6)}" fill="#fff"/>
        <circle cx="${x + k(8)}" cy="${y}" r="${k(4.6)}" fill="#fff"/>
        <circle cx="${x - k(8)}" cy="${y + k(0.6)}" r="${k(2.4)}" fill="#3a2318"/>
        <circle cx="${x + k(8)}" cy="${y + k(0.6)}" r="${k(2.4)}" fill="#3a2318"/>
        <circle cx="${x - k(9.2)}" cy="${y - k(1.4)}" r="${k(0.9)}" fill="#fff"/>
        <circle cx="${x + k(6.8)}" cy="${y - k(1.4)}" r="${k(0.9)}" fill="#fff"/>
      </g>
      <ellipse class="blush" cx="${x - k(13)}" cy="${y + k(6)}" rx="${k(3)}" ry="${k(1.7)}" fill="#ff9db3" opacity=".55"/>
      <ellipse class="blush" cx="${x + k(13)}" cy="${y + k(6)}" rx="${k(3)}" ry="${k(1.7)}" fill="#ff9db3" opacity=".55"/>
      <path class="mouth" d="${smile}" fill="none" stroke="#3a2318" stroke-width="${Math.max(1.4, k(1.8))}" stroke-linecap="round"/>
    </g>`;
  }

  /* Where each cookie keeps its face, tuned to its shape. */
  const FACE_SPOT = {
    chip: [50, 50], velvet: [50, 54], matcha: [50, 52], blueberry: [50, 51],
    lemon: [34, 50], sandwich: [50, 29],
  };

  function svg(inner, label) {
    return `<svg viewBox="0 0 100 100" role="img" aria-label="${label}">${inner}</svg>`;
  }

  const LABELS = {
    chip: "chocolate chip", velvet: "red velvet", matcha: "matcha",
    blueberry: "blueberry", lemon: "lemon", sandwich: "strawberry sandwich",
  };
  const SPECIAL_LABELS = { row: "striped (row)", col: "striped (column)", bomb: "stuffed" };

  window.Art = {
    COLORS,
    LABELS,
    installDefs() {
      if (!document.getElementById("g-chip")) document.body.insertAdjacentHTML("afterbegin", DEFS);
    },
    cookie(color, special) {
      if (special === "rainbow") return svg(RAINBOW + face(50, 50, 0.9), "rainbow cookie");
      const base = BASES[color] || BASES.chip;
      const label = (special ? SPECIAL_LABELS[special] + " " : "") + (LABELS[color] || "cookie");
      const spot = FACE_SPOT[color] || [50, 50];
      return svg(base + (special ? OVERLAYS[special] || "" : "") + face(spot[0], spot[1], 0.9),
        label);
    },
    tin: () => svg(TIN + face(50, 57, 0.55, true), "biscuit tin"),
    choco: () => svg(CHOCO + face(50, 52, 0.8, true), "melting chocolate"),
    crumbColor(color) {
      return color && COLORS[color] ? COLORS[color].crumb : "#d9963f";
    },
    face,
  };
})();
