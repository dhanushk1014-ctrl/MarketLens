import type { ReactNode } from "react";

export interface Datum {
  name: string;
  count: number;
  color?: string;
}

export function Panel(props: { title: string; text: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`card panel ${props.wide ? "wide" : ""}`}>
      <h2>{props.title}</h2>
      <p className="muted">{props.text}</p>
      {props.children}
    </section>
  );
}

export function BarList({ data, empty }: { data: Datum[]; empty: string }) {
  const max = Math.max(1, ...data.map(d => d.count));
  if (data.every(d => d.count === 0)) return <p className="chart-empty">{empty}</p>;

  return (
    <ul className="bar-list">
      {data.map(d => (
        <li key={d.name}>
          <span className="bar-name">{d.name}</span>
          <span className="bar-track">
            <span
              className="bar-fill"
              style={{ width: `${(d.count / max) * 100}%`, background: d.color }}
            />
          </span>
          <strong>{d.count}</strong>
        </li>
      ))}
    </ul>
  );
}

export function ColumnChart({
  data,
  empty,
}: {
  data: { key: string; label: string; fullLabel: string; count: number }[];
  empty: string;
}) {
  const max = Math.max(1, ...data.map(d => d.count));
  if (data.every(d => d.count === 0)) return <p className="chart-empty">{empty}</p>;

  return (
    <ol className="columns">
      {data.map(d => (
        <li key={d.key} title={`${d.fullLabel}: ${d.count} notes`}>
          <span className="column-area">
            <span className="column-value">{d.count || ""}</span>
            <span className="column-bar" style={{ height: `${(d.count / max) * 82}%` }} />
          </span>
          <span className="column-label">{d.label}</span>
          <span className="sr-only">
            {d.fullLabel}: {d.count}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Donut({ data, empty }: { data: Datum[]; empty: string }) {
  const total = data.reduce((sum, d) => sum + d.count, 0);
  if (total === 0) return <p className="chart-empty">{empty}</p>;

  return (
    <div className="donut">
      <svg viewBox="0 0 42 42" role="img" aria-label={`${total} opportunities`}>
        {data.map((d, index) => {
          const share = (d.count / total) * 100;
          const before =
            (data.slice(0, index).reduce((sum, item) => sum + item.count, 0) / total) * 100;
          return share > 0 ? (
            <circle
              key={d.name}
              cx="21"
              cy="21"
              r="15.915"
              stroke={d.color}
              strokeDasharray={`${share} ${100 - share}`}
              strokeDashoffset={25 - before}
            />
          ) : null;
        })}
        <text x="21" y="23.500">{total}</text>
      </svg>
      <ul>
        {data.map(d => (
          <li key={d.name}>
            <i style={{ background: d.color }} />
            <span>{d.name}</span>
            <strong>{d.count}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
