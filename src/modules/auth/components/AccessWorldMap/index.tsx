import type { CSSProperties } from "react";

import { ROUTES } from "./routes.generated";
import styles from "./styles.module.css";

export function AccessWorldMap() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 1000 460"
      preserveAspectRatio="xMidYMid slice"
      className={styles.worldMap}>
      <defs>
        <mask id="auth-land" maskUnits="userSpaceOnUse" style={{ maskType: "alpha" }}>
          <image href="/data/world-outline.svg" width="1000" height="460" />
        </mask>
        <pattern id="auth-dots" width="3.5" height="3.5" patternUnits="userSpaceOnUse">
          <circle cx="1.75" cy="1.75" r=".7" fill="currentColor" />
        </pattern>
        <pattern id="auth-ocean" width="7" height="7" patternUnits="userSpaceOnUse">
          <circle cx="1.75" cy="1.75" r=".35" fill="currentColor" />
        </pattern>
        <radialGradient id="auth-relief" cx="50%" cy="48%" r="65%">
          <stop offset="0" stopColor="white" stopOpacity=".15" />
          <stop offset=".4" stopColor="white" stopOpacity=".55" />
          <stop offset=".65" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="auth-fade">
          <rect width="1000" height="460" fill="url(#auth-relief)" />
        </mask>
      </defs>
      <g mask="url(#auth-fade)">
        <rect width="1000" height="460" fill="url(#auth-ocean)" opacity=".12" />
        <rect width="1000" height="460" mask="url(#auth-land)" fill="url(#auth-dots)" opacity=".65" />
        <g className={styles.coordinates}>
          <path d="M143 40H857 M57 126H943 M26 230H974 M57 334H943 M143 420H857" />
          <path d="M305 5L286 19L262 40L240 65L220 94L205 126L193 160L187 195L184 230L187 265L193 300L205 334L220 366L240 395L262 420L286 441L305 455 M403 5L393 19L381 40L370 65L360 94L352 126L347 160L343 195L342 230L343 265L347 300L352 334L360 366L370 395L381 420L393 441L403 455 M500 5V455 M597 5L607 19L619 40L630 65L640 94L648 126L653 160L657 195L658 230L657 265L653 300L648 334L640 366L630 395L619 420L607 441L597 455 M695 5L714 19L738 40L760 65L780 94L795 126L807 160L813 195L816 230L813 265L807 300L795 334L780 366L760 395L738 420L714 441L695 455" />
          <path d="M179 230h10 M184 225v10 M337 230h10 M342 225v10 M653 230h10 M658 225v10 M811 230h10 M816 225v10" />
          <text x="262" y="430">
            120° W
          </text>
          <text x="381" y="430">
            60° W
          </text>
          <text x="500" y="430">
            0°
          </text>
          <text x="619" y="430">
            60° E
          </text>
          <text x="738" y="430">
            120° E
          </text>
          <text x="32" y="227">
            0°
          </text>
          <text x="63" y="123">
            30° N
          </text>
          <text x="63" y="331">
            30° S
          </text>
        </g>
      </g>
      <g className={styles.routes}>
        {ROUTES.map(({ from: [fromX, fromY], to: [toX, toY], origin, destination, path, style }) => (
          <g key={`${origin}-${destination}`} className={styles.route} style={style as CSSProperties}>
            <path className={styles.line} d={path} pathLength={1} />
            <circle className={styles.traveler} r={1.5} style={{ offsetPath: `path("${path}")` }} />
            <g className={styles.mark}>
              <circle cx={fromX} cy={fromY} r={1.2} />
              <text x={fromX} y={fromY} dy="12">
                {origin}
              </text>
            </g>
            <circle className={styles.departure} cx={fromX} cy={fromY} r={2} />
            <circle className={styles.arrival} cx={toX} cy={toY} r={2} />
            <circle className={styles.arrivalRing} cx={toX} cy={toY} r={5} />
            <g className={`${styles.mark} ${styles.arrival}`}>
              <circle cx={toX} cy={toY} r={1.2} />
              <text x={toX} y={toY} dy="12">
                {destination}
              </text>
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}
