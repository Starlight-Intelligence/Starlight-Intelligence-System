// Deterministic SVG starfield — seeded PRNG so SSR and client markup are
// identical (no hydration mismatch). Pure decoration; respects
// prefers-reduced-motion via the global animation kill-switch.

import { generateStars } from "./starfield-data.mjs";

export function Starfield({
  seed = 1969,
  count = 140,
  className = "",
}: {
  seed?: number;
  count?: number;
  className?: string;
}) {
  const stars = generateStars(seed, count);
  return (
    <svg
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
      preserveAspectRatio="xMidYMid slice"
      viewBox="0 0 100 100"
      aria-hidden="true"
    >
      {stars.map((s, i) => (
        <circle
          key={i}
          cx={s.x}
          cy={s.y}
          r={s.r * 0.18}
          fill={s.color}
          opacity={s.opacity}
          className={s.twinkle ? "animate-brain-node" : undefined}
          style={s.twinkle ? { animationDelay: `${s.delay}s` } : undefined}
        />
      ))}
    </svg>
  );
}
