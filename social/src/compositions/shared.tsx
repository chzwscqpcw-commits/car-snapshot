import React from "react";
import { Sequence, useVideoConfig } from "remotion";
import { Closing } from "../brand/Closing";
import { Drift, Sheen } from "../brand/Ambient";
import { Frame } from "../brand/Frame";
import { Bars, type BarDatum } from "../brand/charts";
import { Caption, Hook } from "../brand/Text";
import { SAFE, T } from "../brand/theme";
import type { Common, RankRow } from "../props";
import { barRowHeight } from "./layout";

/**
 * Where the beats land, in frames at 30 fps. The hook's spring starts before
 * frame 0 so the first frame already shows the headline: TikTok, Instagram
 * and Facebook take frame 0 as the cover unless one is chosen by hand, and a
 * fade from black made an unreadable thumbnail.
 */
export const BEAT = {
  hook: -40,
  intro: 36,
  data: 70,
  outro: 350,
  closing: 470,
} as const;

/** Hook size by length, so long headlines still fit the top third. */
export function hookSize(hook: Common["hook"]): number {
  const n = hook.map((s) => (typeof s === "string" ? s : s.em)).join("").length;
  return n > 40 ? 84 : n > 30 ? 94 : 104;
}

/**
 * The shape of most clips: frame, hook, intro line, a data area, an outro
 * line, then the closing card. Compositions put their data area in `children`.
 */
export const Clip: React.FC<{ p: Common; intro?: string; outro?: string; closingAt?: number; children: React.ReactNode }> = ({
  p,
  intro,
  outro,
  closingAt = BEAT.closing,
  children,
}) => {
  const { durationInFrames } = useVideoConfig();
  return (
    <Frame eyebrow={p.eyebrow} source={p.source} music={p.music}>
      <Sequence from={0} durationInFrames={closingAt + 12} layout="none">
        <Hook segments={p.hook} size={hookSize(p.hook)} delay={BEAT.hook} />
        {intro ? (
          <Caption top={560} delay={BEAT.intro} size={40} color={T.muted}>
            {intro}
          </Caption>
        ) : null}
        <Drift to={closingAt}>{children}</Drift>
        <Sheen from={BEAT.data + 90} top={690} height={720} />
        {outro ? (
          <Caption top={SAFE.bottom - 110} delay={BEAT.outro} size={40} color={T.soft}>
            {outro}
          </Caption>
        ) : null}
      </Sequence>
      <Sequence from={closingAt} durationInFrames={durationInFrames - closingAt} layout="none">
        <Closing cta={p.cta} plate={p.plate} />
      </Sequence>
    </Frame>
  );
};

/** Ranked bars, the data area of the list-shaped clips. */
export const RankedBars: React.FC<{
  rows: RankRow[];
  marker?: { value: number; label: string };
  max?: number;
  colour?: (row: RankRow, i: number) => string | undefined;
  top?: number;
  rankFrom?: number;
  /** Space kept free below the bars; 0 where the clip has no outro line. */
  reserve?: number;
}> = ({ rows, marker, max, colour, top = 700, rankFrom = 1, reserve }) => {
  const rowHeight = barRowHeight(rows.length, top, reserve);
  const data: BarDatum[] = rows.map((r, i) => ({ label: r.label, value: r.value, display: r.display, sub: r.sub, color: colour?.(r, i) }));
  return <Bars data={data} top={top} startFrame={BEAT.data} marker={marker} max={max} rowHeight={rowHeight} rankFrom={rankFrom} />;
};
