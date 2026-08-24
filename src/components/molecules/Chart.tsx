import React, { useId, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeProvider';
import { radius, spacing } from '../../theme/tokens';
import { Txt } from '../atoms/Txt';

export interface Point {
  label: string;
  value: number;
  /** optional secondary figure shown in the tooltip */
  meta?: string;
}

const niceCeil = (n: number): number => {
  if (n <= 0) return 1;
  const mag = Math.pow(10, Math.floor(Math.log10(n)));
  const step = [1, 2, 2.5, 5, 10].find((s) => n <= s * mag) ?? 10;
  return step * mag;
};

/** Smooth cubic path through the points — avoids the jagged look of polyline. */
function smoothPath(pts: { x: number; y: number }[], close?: { baseY: number }): string {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  if (close) d += ` L ${pts[pts.length - 1].x} ${close.baseY} L ${pts[0].x} ${close.baseY} Z`;
  return d;
}

/**
 * Area chart with gridlines, an average marker and touch/hover tooltips.
 * Used for revenue trends on the dashboard and reports.
 */
export function AreaChart({
  data,
  height = 200,
  format = (v: number) => String(Math.round(v)),
  color,
  showAverage = true,
}: {
  data: Point[];
  height?: number;
  format?: (v: number) => string;
  color?: string;
  showAverage?: boolean;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(600);
  const [active, setActive] = useState<number | null>(null);
  const fillId = `area${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const stroke = color ?? colors.brand;

  const padL = 52;
  // wide enough for the right-anchored "avg" marker and the final date label
  const padR = 34;
  const padT = 12;
  const padB = 26;

  const { pts, max, avg, avgY } = useMemo(() => {
    const values = data.map((d) => d.value);
    const rawMax = Math.max(...values, 0);
    const max = niceCeil(rawMax || 1);
    const innerW = Math.max(1, width - padL - padR);
    const innerH = Math.max(1, height - padT - padB);
    const stepX = data.length > 1 ? innerW / (data.length - 1) : 0;
    const pts = data.map((d, i) => ({
      x: padL + i * stepX,
      y: padT + innerH - (d.value / max) * innerH,
    }));
    const avg = values.length ? values.reduce((s, v) => s + v, 0) / values.length : 0;
    return { pts, max, avg, avgY: padT + innerH - (avg / max) * innerH };
  }, [data, width, height]);

  if (!data.length) return null;

  const baseY = height - padB;
  const gridValues = [0, 0.25, 0.5, 0.75, 1];

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ width: '100%' }}>
      <Svg width="100%" height={height}>
        <Defs>
          <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={stroke} stopOpacity="0.30" />
            <Stop offset="1" stopColor={stroke} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>

        {gridValues.map((g) => {
          const y = padT + (height - padT - padB) * (1 - g);
          return (
            <G key={g}>
              <Line x1={padL} y1={y} x2={width - padR} y2={y} stroke={colors.border} strokeWidth={1} />
              <SvgText x={padL - 8} y={y + 4} fill={colors.textFaint} fontSize="10" textAnchor="end">
                {format(max * g)}
              </SvgText>
            </G>
          );
        })}

        <Path d={smoothPath(pts, { baseY })} fill={`url(#${fillId})`} />
        <Path d={smoothPath(pts)} stroke={stroke} strokeWidth={2.5} fill="none" strokeLinecap="round" />

        {showAverage && avg > 0 ? (
          <G>
            <Line x1={padL} y1={avgY} x2={width - padR} y2={avgY} stroke={colors.textFaint} strokeWidth={1} strokeDasharray="4 4" />
            <SvgText x={width - padR + 32} y={avgY - 5} fill={colors.textFaint} fontSize="9" textAnchor="end">
              avg {format(avg)}
            </SvgText>
          </G>
        ) : null}

        {active !== null && pts[active] ? (
          <G>
            <Line x1={pts[active].x} y1={padT} x2={pts[active].x} y2={baseY} stroke={stroke} strokeWidth={1} strokeDasharray="3 3" />
            <Circle cx={pts[active].x} cy={pts[active].y} r={5} fill={stroke} stroke={colors.surface} strokeWidth={2} />
          </G>
        ) : (
          <Circle cx={pts[pts.length - 1].x} cy={pts[pts.length - 1].y} r={4} fill={stroke} stroke={colors.surface} strokeWidth={2} />
        )}

        {/* x labels: first, middle, last only — keeps it readable at any width.
            The outer two anchor inward so they never spill past the plot area. */}
        {[0, Math.floor(data.length / 2), data.length - 1].map((i, n) =>
          data[i] ? (
            <SvgText
              key={i}
              x={pts[i].x}
              y={height - 8}
              fill={colors.textFaint}
              fontSize="10"
              textAnchor={n === 0 ? 'start' : n === 2 ? 'end' : 'middle'}
            >
              {data[i].label}
            </SvgText>
          ) : null,
        )}
      </Svg>

      {/* invisible hit targets for tooltip */}
      <View style={{ position: 'absolute', top: 0, left: padL, right: padR, height: height - padB, flexDirection: 'row' }}>
        {data.map((d, i) => (
          <Pressable
            key={i}
            style={{ flex: 1 }}
            onHoverIn={() => setActive(i)}
            onHoverOut={() => setActive(null)}
            onPressIn={() => setActive(i)}
            onPressOut={() => setActive(null)}
          />
        ))}
      </View>

      {active !== null && data[active] ? (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: Math.min(Math.max(0, pts[active].x - 60), Math.max(0, width - 130)),
            backgroundColor: colors.text,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.sm,
            borderRadius: radius.sm,
            minWidth: 120,
          }}
          pointerEvents="none"
        >
          <Txt variant="caption" style={{ color: colors.surface, opacity: 0.7 }}>
            {data[active].label}
          </Txt>
          <Txt variant="label" style={{ color: colors.surface }}>
            {format(data[active].value)}
          </Txt>
          {data[active].meta ? (
            <Txt variant="caption" style={{ color: colors.surface, opacity: 0.7 }}>
              {data[active].meta}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Compact inline trend line for stat cards. */
export function Sparkline({ values, color, height = 34 }: { values: number[]; color?: string; height?: number }) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(120);
  // ids are document-global on web — derive a unique one per instance so two
  // sparklines of different colours do not share a fill
  const fillId = `spark${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const stroke = color ?? colors.brand;
  if (values.length < 2) return <View style={{ height }} />;

  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) => ({
    x: (i / (values.length - 1)) * width,
    y: height - 3 - ((v - min) / span) * (height - 6),
  }));

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ width: '100%', height }}>
      <Svg width="100%" height={height}>
        <Defs>
          <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={stroke} stopOpacity="0.22" />
            <Stop offset="1" stopColor={stroke} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Path d={smoothPath(pts, { baseY: height })} fill={`url(#${fillId})`} />
        <Path d={smoothPath(pts)} stroke={stroke} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

/** Donut for payment-method / category splits. */
export function Donut({
  segments,
  size = 150,
  thickness = 22,
  centerLabel,
  centerValue,
}: {
  segments: { label: string; value: number; color: string }[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
}) {
  const { colors } = useTheme();
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = (size - thickness) / 2;
  const c = size / 2;
  const circumference = 2 * Math.PI * r;

  let offset = 0;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <G transform={`rotate(-90 ${c} ${c})`}>
          <Circle cx={c} cy={c} r={r} stroke={colors.surfaceSunken} strokeWidth={thickness} fill="none" />
          {total > 0 &&
            segments.map((s, i) => {
              const len = (s.value / total) * circumference;
              const el = (
                <Circle
                  key={i}
                  cx={c}
                  cy={c}
                  r={r}
                  stroke={s.color}
                  strokeWidth={thickness}
                  fill="none"
                  strokeDasharray={`${len} ${circumference - len}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                />
              );
              offset += len;
              return el;
            })}
        </G>
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        {centerValue ? <Txt variant="subheading">{centerValue}</Txt> : null}
        {centerLabel ? (
          <Txt variant="caption" tone="faint">
            {centerLabel}
          </Txt>
        ) : null}
      </View>
    </View>
  );
}

/** Horizontal ranked bars — top sellers, category mix. */
export function BarList({
  items,
  format = (v: number) => String(v),
  color,
}: {
  items: { label: string; value: number; sub?: string }[];
  format?: (v: number) => string;
  color?: string;
}) {
  const { colors } = useTheme();
  const max = Math.max(...items.map((i) => i.value), 1);
  const tint = color ?? colors.brand;

  return (
    <View style={{ gap: spacing.md }}>
      {items.map((item, i) => (
        <View key={`${item.label}-${i}`} style={{ gap: 5 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Txt variant="label" style={{ flex: 1 }} numberOfLines={1}>
              {item.label}
            </Txt>
            {item.sub ? (
              <Txt variant="caption" tone="faint">
                {item.sub}
              </Txt>
            ) : null}
            <Txt variant="label">{format(item.value)}</Txt>
          </View>
          <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.surfaceSunken, overflow: 'hidden' }}>
            <View
              style={{
                width: `${Math.max(2, (item.value / max) * 100)}%`,
                height: '100%',
                borderRadius: radius.pill,
                backgroundColor: tint,
                opacity: 1 - i * 0.11,
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}
