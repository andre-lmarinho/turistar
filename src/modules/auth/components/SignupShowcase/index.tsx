import Image, { getImageProps } from "next/image";
import { useTranslations } from "next-intl";
import type { CSSProperties } from "react";

import { Check, DollarSign, Kanban, LandPlot, Plane } from "@/ui/components/icon";

import { WorldMapTexture } from "../WorldMapTexture";
import alps from "./media/alps.webp";
import paris from "./media/paris.webp";
import venice from "./media/venice.webp";

import styles from "./styles.module.css";

const DESTINATIONS = [
  {
    src: paris,
    label: "Paris",
    code: "FR",
    point: [191, 28],
    sizes: "(min-width: 1024px) min(300px, 24vw, 45dvh), 1px",
    className: "left-[7%] top-[21%] w-[44%] -rotate-6",
    aspect: "aspect-[5/4]",
  },
  {
    src: alps,
    label: "Alps",
    code: "ALPS",
    point: [252, 79],
    sizes: "(min-width: 1024px) min(240px, 18vw, 35dvh), 1px",
    className: "right-[7%] top-[10%] w-[35%] rotate-6",
    aspect: "aspect-[4/3]",
  },
  {
    src: venice,
    label: "Venezia",
    code: "IT",
    point: [326, 87],
    sizes: "(min-width: 1024px) min(240px, 18vw, 35dvh), 1px",
    className: "right-[6%] top-[50%] w-[36%] rotate-3",
    aspect: "aspect-[4/3]",
  },
] as const;

const ROUTES = ["M191 28 Q229 28 252 79", "M252 79 Q291 61 326 87"] as const;

const FEATURES = [
  {
    Icon: Plane,
    title: "itineraryFeatureTitle",
    description: "itineraryFeatureDescription",
  },
  {
    Icon: Kanban,
    title: "organizeFeatureTitle",
    description: "organizeFeatureDescription",
  },
  {
    Icon: LandPlot,
    title: "overviewFeatureTitle",
    description: "overviewFeatureDescription",
  },
] as const;

export function SignupShowcase() {
  const t = useTranslations();

  const { props: leadPhoto } = getImageProps({
    src: DESTINATIONS[0].src,
    alt: "",
    fill: true,
    sizes: DESTINATIONS[0].sizes,
  });

  return (
    <>
      <link
        rel="preload"
        as="image"
        href={leadPhoto.src}
        imageSrcSet={leadPhoto.srcSet}
        imageSizes={leadPhoto.sizes}
        media="(min-width: 1024px)"
        fetchPriority="high"
      />

      <aside
        className={`${styles.showcase} relative isolate m-3 hidden min-h-0 min-w-0 rounded-2xl border bg-muted/50 lg:flex lg:flex-col`}>
        {/* Animation preference */}
        <label
          className={`${styles.motionControl} flex shrink-0 items-center justify-end gap-2 px-5 pt-4 text-xs text-muted-foreground`}>
          <input
            type="checkbox"
            className={`${styles.pause} size-3.5 accent-teal-700 dark:accent-teal-300`}
          />
          {t("pauseShowcaseAnimation")}
        </label>

        {/* Travel composition */}
        <div
          className={`${styles.stage} relative flex min-h-0 min-w-0 flex-1 items-center justify-center p-4`}>
          {/* Cartographic background */}
          <div aria-hidden="true" className={styles.mapBackground}>
            <svg aria-hidden="true" focusable="false" viewBox="0 0 600 620" className={styles.mapFrame}>
              <g transform="translate(-2840 -382) scale(6)">
                <WorldMapTexture idPrefix="signup" patternScale={1 / 6} />

                {/* Equal Earth graticule at 10° intervals */}
                <g fill="none" stroke="currentColor" strokeWidth=".12" strokeDasharray=".2 .6" opacity=".65">
                  {/* Parallels */}
                  <path d="M40 300.1H960 M29.8 265.4H970.2 M26.3 230H973.7 M29.8 194.6H970.2 M40 159.9H960 M57 126.2H943 M80.2 94.4H919.8 M109.3 65.2H890.7 M143.2 39.5H856.8 M178.6 18.7H821.4 M207.7 4.6H792.3" />

                  {/* Western meridians */}
                  <path d="M397.8 300.1L395.5 265.4L394.7 230L395.5 194.6L397.8 159.9L401.5 126.2L406.7 94.4L413.2 65.2L420.7 39.5L428.6 18.7L435 4.6" />

                  <path d="M423.3 300.1L421.6 265.4L421.1 230L421.6 194.6L423.3 159.9L426.2 126.2L430 94.4L434.9 65.2L440.5 39.5L446.4 18.7L451.3 4.6" />

                  <path d="M448.9 300.1L447.8 265.4L447.4 230L447.8 194.6L448.9 159.9L450.8 126.2L453.4 94.4L456.6 65.2L460.4 39.5L464.3 18.7L467.5 4.6" />

                  <path d="M474.4 300.1L473.9 265.4L473.7 230L473.9 194.6L474.4 159.9L475.4 126.2L476.7 94.4L478.3 65.2L480.2 39.5L482.1 18.7L483.8 4.6" />

                  {/* Prime meridian */}
                  <path d="M500 300.1V4.6" />

                  {/* Eastern meridians */}
                  <path d="M525.6 300.1L526.1 265.4L526.3 230L526.1 194.6L525.6 159.9L524.6 126.2L523.3 94.4L521.7 65.2L519.8 39.5L517.9 18.7L516.2 4.6" />

                  <path d="M551.1 300.1L552.2 265.4L552.6 230L552.2 194.6L551.1 159.9L549.2 126.2L546.6 94.4L543.4 65.2L539.6 39.5L535.7 18.7L532.5 4.6" />

                  <path d="M576.7 300.1L578.4 265.4L578.9 230L578.4 194.6L576.7 159.9L573.8 126.2L570 94.4L565.1 65.2L559.5 39.5L553.6 18.7L548.7 4.6" />

                  <path d="M602.2 300.1L604.5 265.4L605.3 230L604.5 194.6L602.2 159.9L598.5 126.2L593.3 94.4L586.8 65.2L579.3 39.5L571.4 18.7L565 4.6" />

                  <path d="M627.8 300.1L630.6 265.4L631.6 230L630.6 194.6L627.8 159.9L623.1 126.2L616.6 94.4L608.5 65.2L599.1 39.5L589.3 18.7L581.2 4.6" />

                  <path d="M653.3 300.1L656.7 265.4L657.9 230L656.7 194.6L653.3 159.9L647.7 126.2L639.9 94.4L630.2 65.2L618.9 39.5L607.1 18.7L597.4 4.6" />

                  <path d="M678.9 300.1L682.9 265.4L684.2 230L682.9 194.6L678.9 159.9L672.3 126.2L663.3 94.4L651.9 65.2L638.8 39.5L625 18.7L613.7 4.6" />
                </g>
              </g>
            </svg>
          </div>

          <div dir="ltr" className={`${styles.board} relative isolate`}>
            {/* Geographic annotation */}
            <div
              aria-hidden="true"
              className="absolute left-[7%] top-[3%] font-mono text-[1.7cqw] leading-relaxed tracking-wider text-muted-foreground">
              <p>48°51′ N / 02°21′ E</p>
              <p className="opacity-60">45°26′ N / 12°20′ E</p>
            </div>

            {/* Interactive compass */}
            <label
              className={`${styles.compass} absolute right-[8%] top-0 z-30 grid min-h-6 min-w-6 w-[7%] cursor-pointer place-items-center rounded-sm`}>
              <input type="checkbox" className={`${styles.compassToggle} sr-only`} />

              <span className="sr-only">{t("showcaseCompass")}</span>

              <svg
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 64 64"
                className="w-full text-muted-foreground">
                <g fill="none" stroke="currentColor" strokeWidth=".75" opacity=".6">
                  <circle cx="32" cy="35" r="21" />
                  <circle cx="32" cy="35" r="16" strokeDasharray="1 3" />
                  <path d="M32 10V14 M32 56V60 M7 35H11 M53 35H57" />
                </g>

                <path d="M32 17L38 42L32 38L26 42Z" fill="currentColor" className={styles.needle} />

                <text x="32" y="7" fill="currentColor" textAnchor="middle" fontSize="7">
                  N
                </text>
              </svg>
            </label>

            {/* Travel routes */}
            <svg
              aria-hidden="true"
              focusable="false"
              viewBox="0 0 600 620"
              className="pointer-events-none absolute inset-0 -z-10 size-full text-teal-700 dark:text-teal-300">
              {ROUTES.map((path, index) => (
                <g key={path} data-leg={index}>
                  {/* Planned route */}
                  <path
                    d={path}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.25"
                    strokeDasharray="3 6"
                    strokeLinecap="round"
                    opacity=".45"
                  />

                  {/* Completed route */}
                  <path
                    d={path}
                    pathLength={1}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeDasharray="1"
                    strokeLinecap="round"
                    className={styles.route}
                  />

                  {/* Traveler */}
                  <circle
                    r="3"
                    fill="currentColor"
                    className={styles.traveler}
                    style={
                      {
                        offsetPath: `path("${path}")`,
                      } satisfies CSSProperties
                    }
                  />
                </g>
              ))}

              {/* Geographic destination markers */}
              {DESTINATIONS.map(({ label, point: [cx, cy] }, index) => (
                <g key={label} data-stop={index}>
                  <circle cx={cx} cy={cy} r="11" fill="currentColor" opacity=".08" />

                  <circle
                    cx={cx}
                    cy={cy}
                    r="6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    opacity=".5"
                  />

                  <circle
                    cx={cx}
                    cy={cy}
                    r="8"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1"
                    className={styles.pulse}
                  />

                  <circle cx={cx} cy={cy} r="2.5" fill="currentColor" />

                  <text
                    x={cx}
                    y={cy - 15}
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="10"
                    fontWeight="500"
                    letterSpacing="1">
                    0{index + 1}
                  </text>
                </g>
              ))}
            </svg>

            {/* Destination photographs */}
            {DESTINATIONS.map((destination, index) => (
              <figure
                key={destination.label}
                data-stop={index}
                className={`${styles.photo} absolute z-10 rounded-sm bg-white p-[1.3cqw] shadow-md ring-1 ring-black/5 hover:z-30 focus-within:z-30 hover:shadow-xl motion-safe:transition-[scale,rotate,box-shadow] motion-safe:duration-300 motion-safe:hover:scale-[1.035] motion-safe:hover:rotate-0 ${destination.className}`}>
                <div className={`relative bg-neutral-100 ${destination.aspect}`}>
                  <Image
                    src={destination.src}
                    sizes={destination.sizes}
                    fill
                    alt=""
                    className="rounded-[1px] object-cover"
                  />
                </div>

                <figcaption className="flex items-center justify-between gap-[1cqw] px-[.7cqw] pt-[1.7cqw] pb-[.5cqw]">
                  <div className="flex min-w-0 items-center gap-[1.3cqw]">
                    <span className="font-mono text-[1.6cqw] text-neutral-400">0{index + 1}</span>

                    <span className="text-[2.2cqw] leading-tight font-medium text-neutral-700">
                      {destination.label}
                    </span>
                  </div>

                  <span className="font-mono text-[1.6cqw] tracking-widest text-neutral-400">
                    {destination.code}
                  </span>
                </figcaption>

                {/* Collectible photograph */}
                <label className={`${styles.collectPhoto} absolute inset-0 cursor-pointer rounded-sm`}>
                  <input type="checkbox" className={`${styles.collected} sr-only`} />

                  <span className="sr-only">
                    {t("showcaseCollectPhoto", {
                      destination: destination.label,
                    })}
                  </span>

                  <span
                    className={`${styles.collectedMark} absolute inset-e-[2cqw] top-[2cqw] grid size-[4cqw] place-items-center rounded-full bg-teal-700 text-white dark:bg-teal-300 dark:text-teal-950`}>
                    <Check aria-hidden="true" className="size-[2.5cqw]" />
                  </span>
                </label>
              </figure>
            ))}

            {/* Itinerary */}
            <div className="absolute bottom-[8%] left-[7%] z-20 w-[44%] rounded-xl border bg-card/95 p-[2.5cqw] shadow-sm backdrop-blur-sm">
              <div className="mb-[2cqw] flex items-center justify-between gap-[1.5cqw]">
                <div className="flex items-center gap-[1.3cqw]">
                  <Plane
                    aria-hidden="true"
                    className="size-[2.8cqw] shrink-0 text-teal-700 dark:text-teal-300"
                  />

                  <span className="text-[2.2cqw] font-medium">{t("itinerary")}</span>
                </div>

                <span className="font-mono text-[1.6cqw] text-muted-foreground">03</span>
              </div>

              <ol className="relative">
                {DESTINATIONS.map((destination, index) => (
                  <li
                    key={destination.label}
                    data-stop={index}
                    className={`${styles.stop} relative flex items-center gap-[1.5cqw] rounded-md px-[1.2cqw] py-[1.4cqw]`}>
                    <span
                      className={`${styles.stopMarker} relative z-10 size-[1.2cqw] shrink-0 rounded-full border border-teal-700 bg-card dark:border-teal-300`}
                    />

                    <span className="font-mono text-[1.7cqw] text-muted-foreground">0{index + 1}</span>

                    <span className="text-[2cqw] font-medium">{destination.label}</span>

                    <span className="ms-auto font-mono text-[1.5cqw] text-muted-foreground">
                      {destination.code}
                    </span>
                  </li>
                ))}
              </ol>

              {/* Itinerary progress */}
              <div className="mt-[2cqw] grid grid-cols-3 gap-[.8cqw]">
                {DESTINATIONS.map(({ label }, index) => (
                  <span key={label} data-stop={index} className="h-[.6cqw] rounded-full bg-muted">
                    <span
                      className={`${styles.progress} block size-full rounded-full bg-teal-700 dark:bg-teal-300`}
                    />
                  </span>
                ))}
              </div>
            </div>

            {/* Illustrative budget */}
            <div
              aria-hidden="true"
              className="absolute right-[7%] bottom-[6%] z-20 w-[33%] rounded-xl border bg-card/95 p-[2cqw] shadow-sm backdrop-blur-sm">
              <div className="flex items-center justify-between gap-[1cqw]">
                <div className="flex items-center gap-[1cqw]">
                  <DollarSign className="size-[2.6cqw] shrink-0 text-muted-foreground" />

                  <span className="text-[2cqw] font-medium">{t("budgetLabel")}</span>
                </div>

                <span className="font-mono text-[2cqw] font-medium tabular-nums">€1,480</span>
              </div>

              <div className="mt-[1.8cqw] flex h-[.85cqw] gap-[.5cqw]">
                <span className="w-[45%] rounded-full bg-teal-700 dark:bg-teal-300" />
                <span className="w-[30%] rounded-full bg-teal-700/55 dark:bg-teal-300/55" />
                <span className="w-[25%] rounded-full bg-teal-700/20 dark:bg-teal-300/20" />
              </div>
            </div>

            {/* Explorer reward */}

            <div
              className={`${styles.stamp} pointer-events-none absolute right-[-5%] bottom-[-2%] z-40 w-[15%] -rotate-12 rounded-full bg-card p-[.8cqw] text-foreground/80 shadow-sm`}>
              <span className="sr-only">{t("showcaseExplorerStamp")}</span>

              <svg aria-hidden="true" focusable="false" viewBox="0 0 120 120" className="size-full">
                <g fill="none" stroke="currentColor">
                  <circle cx="60" cy="60" r="54" strokeWidth="2" />
                  <circle cx="60" cy="60" r="48" strokeWidth=".7" />
                  <circle cx="60" cy="60" r="44" strokeWidth="1" strokeDasharray="1 3" />

                  <path d="M28 79H92" strokeWidth=".8" />
                </g>

                <text
                  x="60"
                  y="36"
                  textAnchor="middle"
                  fill="currentColor"
                  fontSize="11"
                  fontWeight="600"
                  letterSpacing="2">
                  TURISTAR
                </text>

                <path
                  d="M60 40C62 40 63 42 63 44V52L78 61V65L63 60V67L68 71V74L60 72L52 74V71L57 67V60L42 65V61L57 52V44C57 42 58 40 60 40Z"
                  fill="currentColor"
                />

                <text
                  x="60"
                  y="91"
                  textAnchor="middle"
                  fill="currentColor"
                  fontSize="10"
                  fontWeight="600"
                  letterSpacing=".8">
                  {t("showcaseExplorerStamp")}
                </text>
              </svg>
            </div>
          </div>
        </div>

        {/* Product capabilities */}
        <ul className="m-3 grid grid-cols-3 gap-4 rounded-xl bg-card p-5">
          {FEATURES.map(({ Icon, title, description }) => (
            <li key={title} className="flex min-w-0 flex-col gap-2">
              <div className="flex items-center gap-2">
                <Icon aria-hidden="true" className="size-5 shrink-0 text-teal-700 dark:text-teal-300" />

                <span className="text-sm font-medium leading-snug">{t(title)}</span>
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground xl:text-sm">{t(description)}</p>
            </li>
          ))}
        </ul>
      </aside>
    </>
  );
}
