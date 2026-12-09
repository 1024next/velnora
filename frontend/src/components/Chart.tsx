import { useId } from "react";

interface Point {
  x: number;
  y: number;
}

function smooth(points: Point[]) {
  if (points.length === 0) return "";
  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[Math.max(0, index - 1)];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[Math.min(points.length - 1, index + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    path += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

const days = ["一", "二", "三", "四", "五", "六", "日"];

export function WeekChart({ values, today }: { values: number[]; today: number }) {
  const rawId = useId().replace(/:/g, "");
  if (values.length < 2) return null;
  const clamped = Math.min(Math.max(today, 0), values.length - 1);
  const width = 340;
  const height = 132;
  const left = 10;
  const right = 10;
  const top = 28;
  const bottom = 26;
  const baseline = height - bottom;
  const innerW = width - left - right;
  const innerH = baseline - top;
  const max = Math.max(...values, 1);
  const points = values.map((value, index) => ({
    x: left + (index * innerW) / (values.length - 1),
    y: top + innerH - (value / max) * innerH,
  }));
  const past = points.slice(0, clamped + 1);
  const future = points.slice(clamped);
  const now = points[clamped];
  const area =
    past.length > 1
      ? `${smooth(past)} L ${past[past.length - 1].x.toFixed(2)} ${baseline} L ${past[0].x.toFixed(2)} ${baseline} Z`
      : "";

  return (
    <svg className="chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="本周每天被带走的件数">
      <defs>
        <linearGradient id={`${rawId}-area`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--glow)" stopOpacity="0.42" />
          <stop offset="100%" stopColor="var(--glow)" stopOpacity="0.04" />
        </linearGradient>
        <radialGradient id={`${rawId}-glow`}>
          <stop offset="0%" stopColor="var(--glow)" stopOpacity="0.8" />
          <stop offset="100%" stopColor="var(--glow)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <line className="chart-base" x1={left} y1={baseline} x2={width - right} y2={baseline} />
      {area ? <path d={area} fill={`url(#${rawId}-area)`} /> : null}
      {future.length > 1 ? <path d={smooth(future)} className="chart-future" /> : null}
      {past.length > 1 ? <path d={smooth(past)} className="chart-past" /> : null}
      <circle className="chart-end" cx={points[0].x} cy={points[0].y} r="4.5" />
      {clamped < points.length - 1 ? (
        <circle className="chart-end" cx={points[points.length - 1].x} cy={points[points.length - 1].y} r="4.5" />
      ) : null}
      <g className="now-marker">
        <circle className="now-glow" cx={now.x} cy={now.y} r="26" fill={`url(#${rawId}-glow)`} />
        <circle cx={now.x} cy={now.y} r="10" fill="var(--white)" />
        <circle cx={now.x} cy={now.y} r="6.5" fill="var(--amber)" />
      </g>
      {points.map((point, index) => (
        <text
          key={days[index] ?? index}
          className={index === clamped ? "axis now" : "axis"}
          x={point.x}
          y={height - 6}
          textAnchor="middle"
        >
          {days[index] ?? String(index + 1)}
        </text>
      ))}
    </svg>
  );
}
