export function MiniSparkline({
  symbol,
  data,
  positive,
  small,
}: {
  symbol: string;
  data: number[];
  positive: boolean;
  small?: boolean;
}) {
  if (data.length < 2) return null;
  const w = 120;
  const h = 40;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const coords = data.map((v, i) => {
    const x = Number(((i / (data.length - 1)) * (w - 4) + 2).toFixed(1));
    const y = Number((h - 6 - ((v - min) / range) * (h - 12)).toFixed(1));
    return { x, y };
  });
  const pts = coords.map((p) => `${p.x},${p.y}`).join(" ");
  const last = coords[coords.length - 1];
  const areaPts = `${coords[0].x},${h} ${pts} ${last.x},${h}`;
  const color = positive ? "var(--delta-up)" : "var(--delta-down)";
  const gradId = `spark-grad-${symbol}`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={small ? "h-7 w-full" : "h-10 w-28"}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={areaPts} fill={`url(#${gradId})`} />
      <polyline
        fill="none"
        stroke={color}
        strokeWidth={small ? 2.8 : 2}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
      {!small && <circle cx={last.x} cy={last.y} r="3" fill={color} />}
    </svg>
  );
}
