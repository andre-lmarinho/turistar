import type { ReactNode } from "react";

type WorldMapTextureProps = {
  idPrefix: string;
  children?: ReactNode;
  patternScale?: number;
};

export function WorldMapTexture({ idPrefix, children, patternScale = 1 }: WorldMapTextureProps) {
  const land = `${idPrefix}-land`;
  const dots = `${idPrefix}-dots`;
  const ocean = `${idPrefix}-ocean`;
  const relief = `${idPrefix}-relief`;
  const fade = `${idPrefix}-fade`;

  return (
    <>
      <defs>
        <mask id={land} maskUnits="userSpaceOnUse" style={{ maskType: "alpha" }}>
          <image href="/data/world-outline.svg" width="1000" height="460" />
        </mask>

        <pattern
          id={dots}
          width="3.5"
          height="3.5"
          patternUnits="userSpaceOnUse"
          patternTransform={`scale(${patternScale})`}>
          <circle cx="1.75" cy="1.75" r=".7" fill="currentColor" />
        </pattern>

        <pattern
          id={ocean}
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform={`scale(${patternScale})`}>
          <circle cx="1.75" cy="1.75" r=".35" fill="currentColor" />
        </pattern>

        <radialGradient id={relief} cx="50%" cy="48%" r="65%">
          <stop offset="0" stopColor="white" stopOpacity=".15" />
          <stop offset=".4" stopColor="white" stopOpacity=".55" />
          <stop offset=".65" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>

        <mask id={fade}>
          <rect width="1000" height="460" fill={`url(#${relief})`} />
        </mask>
      </defs>

      <g mask={`url(#${fade})`}>
        <rect width="1000" height="460" fill={`url(#${ocean})`} opacity=".12" />

        <rect width="1000" height="460" mask={`url(#${land})`} fill={`url(#${dots})`} opacity=".65" />

        {children}
      </g>
    </>
  );
}
