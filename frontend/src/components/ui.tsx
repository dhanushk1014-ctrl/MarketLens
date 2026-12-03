import { useEffect, useId, useRef, type ReactNode } from "react";

const ICONS = {
  dashboard: "M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z",
  competitors: "M4 21V5l8-2v18M12 9h8v12M3 21h18M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2",
  comparison: "M8 3v18M16 3v18M3 8h5M3 14h5M16 10h5M16 16h5",
  research: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5",
  opportunities: "M12 3a6 6 0 0 1 3.5 10.9V17h-7v-3.1A6 6 0 0 1 12 3zM9.500 21h5",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  refresh: "M20 11a8 8 0 1 0-2 6.500M20 5v6h-6",
  search: "M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4",
  spark: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
};

export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function PageHeader(props: { title: string; text: string; children?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{props.title}</h1>
        <p>{props.text}</p>
      </div>
      <div className="button-row">{props.children}</div>
    </header>
  );
}

export function StatCard(props: { label: string; value: ReactNode; hint: string }) {
  return (
    <div className="stat-card">
      <span>{props.label}</span>
      <strong>{props.value}</strong>
      <small>{props.hint}</small>
    </div>
  );
}

export function EmptyState(props: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      <h3>{props.title}</h3>
      <p>{props.text}</p>
      {props.children}
    </div>
  );
}

/** Shows loading and error states; renders children once data is available. */
export function DataState(props: {
  loading: boolean;
  error: string;
  hasData: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (props.loading && !props.hasData) {
    return (
      <div className="loading" role="status">
        <span className="spinner" /> Loading records…
      </div>
    );
  }
  return (
    <>
      {props.error && (
        <div className="alert alert-error" role="alert">
          <span>{props.error}</span>
          <button type="button" className="btn btn-small" onClick={props.onRetry}>
            Try again
          </button>
        </div>
      )}
      {(!props.error || props.hasData) && props.children}
    </>
  );
}

export function SelectFilter(props: {
  label: string;
  allLabel: string;
  value: string;
  options: (string | { value: string; label: string })[];
  onChange: (value: string) => void;
}) {
  const options = props.options.map(o => (typeof o === "string" ? { value: o, label: o } : o));
  // Keep an active selection visible even if the last matching record was removed.
  if (props.value && !options.some(o => o.value === props.value)) {
    options.push({ value: props.value, label: props.value });
  }
  return (
    <label className="field">
      <span>{props.label}</span>
      <select value={props.value} onChange={e => props.onChange(e.target.value)}>
        <option value="">{props.allLabel}</option>
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CheckboxGroup(props: {
  legend: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  // Include saved values that are no longer in the constants so they can be removed.
  const options = [...new Set([...props.options, ...props.selected])];
  return (
    <fieldset className="check-group full">
      <legend>{props.legend}</legend>
      <div>
        {options.map(option => (
          <label className="check-chip" key={option}>
            <input
              type="checkbox"
              checked={props.selected.includes(option)}
              onChange={() => props.onToggle(option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Tags({ items, tone = "" }: { items: string[]; tone?: string }) {
  if (items.length === 0) return null;
  return (
    <div className="tags">
      {items.map(item => (
        <span className={`tag ${tone}`} key={item}>
          {item}
        </span>
      ))}
    </div>
  );
}

/** Side panel used for every form and for the AI summary. */
export function Drawer(props: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby={titleId}
      onCancel={event => {
        event.preventDefault();
        props.onClose();
      }}
    >
      <div className="drawer-head">
        <h2 id={titleId}>{props.title}</h2>
        <button type="button" className="icon-button" onClick={props.onClose} aria-label="Close">
          <Icon name="close" />
        </button>
      </div>
      <div className="drawer-body">{props.children}</div>
    </dialog>
  );
}

/** Renders the headings, bullets and bold text Gemini usually returns, without raw HTML. */
export function FormattedText({ text }: { text: string }) {
  const inline = (line: string) =>
    line.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

  return (
    <div className="formatted">
      {text.split("\n").map((raw, index) => {
        const line = raw.trim();
        if (!line) return null;
        const heading = /^#{1,6}\s+(.*)/.exec(line);
        if (heading) return <h3 key={index}>{inline(heading[1])}</h3>;
        const bullet = /^[-*•]\s+(.*)/.exec(line);
        if (bullet) return <p className="bullet" key={index}>{inline(bullet[1])}</p>;
        return <p key={index}>{inline(line)}</p>;
      })}
    </div>
  );
}
