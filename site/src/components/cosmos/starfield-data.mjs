// Deterministic starfield data, shared by the inline <Starfield> component and
// scripts/build-starfield-svg.mjs, which writes the same stars to a static SVG
// under public/ so repeated hero backgrounds cost one cached request instead of
// ~13 KB of inline markup plus its RSC copy per instance.

function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @typedef {{ x: number, y: number, r: number, opacity: number, color: string, delay: number, twinkle: boolean }} Star
 * @param {number} seed
 * @param {number} count
 * @returns {Star[]}
 */
export function generateStars(seed, count) {
  const rand = mulberry32(seed);
  const colors = [
    "#e2e8f0", // slate — most stars
    "#e2e8f0",
    "#e2e8f0",
    "#a78bfa", // violet accent
    "#67e8f9", // cyan
    "#fcd34d", // amber — K/M class warmth
  ];
  return Array.from({ length: count }, (_, i) => {
    const bright = rand() > 0.85;
    return {
      x: +(rand() * 100).toFixed(2),
      y: +(rand() * 100).toFixed(2),
      r: bright ? +(0.8 + rand() * 0.9).toFixed(2) : +(0.3 + rand() * 0.5).toFixed(2),
      opacity: bright ? +(0.5 + rand() * 0.5).toFixed(2) : +(0.15 + rand() * 0.35).toFixed(2),
      color: colors[Math.floor(rand() * colors.length)],
      delay: +(rand() * 9).toFixed(1),
      twinkle: i % 3 === 0,
    };
  });
}

/** Seeds/counts that GalaxyField serves as static files. */
export const STATIC_STARFIELDS = [
  { seed: 1969, count: 130 },
  { seed: 1969, count: 70 },
];

/** @param {number} seed @param {number} count */
export function staticStarfieldPath(seed, count) {
  return `/assets/cosmos/starfield-${seed}-${count}.svg`;
}

/**
 * Standalone SVG document for the same stars <Starfield> renders inline.
 * The twinkle keyframes mirror .animate-brain-node in globals.css, because an
 * SVG loaded as an image cannot see the page stylesheet.
 * @param {number} seed
 * @param {number} count
 */
export function renderStarfieldSvg(seed, count) {
  const circles = generateStars(seed, count)
    .map((s) => {
      const r = +(s.r * 0.18).toFixed(4);
      const twinkle = s.twinkle ? ` class="t" style="animation-delay:${s.delay}s"` : "";
      return `<circle cx="${s.x}" cy="${s.y}" r="${r}" fill="${s.color}" opacity="${s.opacity}"${twinkle}/>`;
    })
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
<style>@keyframes p{0%,88%,100%{transform:scale(1);opacity:.55}6%{transform:scale(1.35);opacity:1}18%{transform:scale(1.1);opacity:.75}}.t{animation:p 9s ease-in-out infinite;transform-box:fill-box}@media (prefers-reduced-motion:reduce){.t{animation:none}}</style>
${circles}
</svg>
`;
}
