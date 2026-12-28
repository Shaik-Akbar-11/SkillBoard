import { fmtDate } from '../studentConstants.js';

export default function RatingTrendChart({ title, series = [], color = '#126597', height = 180 }) {
  const ordered = [...series]
    .filter(item => Number.isFinite(item?.rating) && item.rating > 0)
    .sort((a, b) => new Date(a.contestDate || 0) - new Date(b.contestDate || 0));

  if (ordered.length < 2) {
    return (
      <div className="sb-empty-inline">
        {title ? <strong>{title}: </strong> : null}
        Not enough rated contests yet to plot a trend chart.
      </div>
    );
  }

  const width = 760;
  const padX = 24;
  const padY = 20;
  const values = ordered.map(p => p.rating);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 50;

  const coords = ordered.map((p, i) => {
    const x = padX + (i / (ordered.length - 1)) * (width - padX * 2);
    const y = padY + (1 - (p.rating - min) / range) * (height - padY * 2);
    return { x, y, ...p };
  });

  const line = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const area = `M${padX},${height - padY} L${line} L${width - padX},${height - padY} Z`;
  const latest = ordered[ordered.length - 1];

  return (
    <figure className="sb-chart-card">
      <figcaption className="spread">
        <div>
          <strong>{title || 'Rating Trend'}</strong>
          <small>{ordered.length} contests · Low {min} · High {max}</small>
        </div>
        <span className="sb-chart-latest" style={{ color }}>
          Latest {latest.rating}
        </span>
      </figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={(title || 'Rating') + ' trend'}>
        <path d={area} fill={color} fillOpacity="0.12" />
        <polyline points={line} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c, idx) => (
          <circle key={idx} cx={c.x} cy={c.y} r="4.5" fill="#061b3d" stroke="white" strokeWidth="1.5">
            <title>{`${c.contestName} · Rating ${c.rating} · ${fmtDate(c.contestDate)}`}</title>
          </circle>
        ))}
      </svg>
      <div className="spread sb-chart-axis">
        <small>{fmtDate(ordered[0].contestDate)}</small>
        <small>{fmtDate(latest.contestDate)}</small>
      </div>
    </figure>
  );
}
