import { useRef, type ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export interface NavItem {
  id: string;
  label: string;
  icon: IconName;
}

export interface Step {
  label: string;
  state: "done" | "current" | "todo";
}

interface Props {
  name: string;
  mark: string;
  tagline: string;
  /** Real sections (shown in the sidebar and as a tab bar on phones). */
  nav?: { items: NavItem[]; current: string; onSelect: (id: string) => void };
  /** Progress through a short flow (shown in the sidebar, and as "Step n of m" on phones). */
  steps?: Step[];
  title: string;
  actions?: ReactNode;
  notice: string;
  sourcesTitle: string;
  sources: ReactNode;
  repoUrl?: string;
  contact?: { href: string; label: string };
  children: ReactNode;
}

export function Shell(p: Props) {
  const dlg = useRef<HTMLDialogElement>(null);
  const open = () => dlg.current?.showModal();
  const close = () => dlg.current?.close();
  const current = p.steps ? p.steps.findIndex((s) => s.state === "current") : -1;

  return (
    <div className="app">
      <a className="skip" href="#content">
        Skip to content
      </a>

      <aside className="side">
        <div className="brand">
          <span className="mark" aria-hidden="true">
            {p.mark}
          </span>
          <span>
            <strong>{p.name}</strong>
            <small>{p.tagline}</small>
          </span>
        </div>

        {p.nav && (
          <nav className="side-nav" aria-label="Sections">
            {p.nav.items.map((n) => (
              <button
                key={n.id}
                className={p.nav!.current === n.id ? "side-link active" : "side-link"}
                aria-current={p.nav!.current === n.id ? "page" : undefined}
                onClick={() => p.nav!.onSelect(n.id)}
              >
                <Icon name={n.icon} />
                {n.label}
              </button>
            ))}
          </nav>
        )}

        {p.steps && (
          <ol className="steps" aria-label="Progress">
            {p.steps.map((s, i) => (
              <li key={s.label} className={`step ${s.state}`} aria-current={s.state === "current" ? "step" : undefined}>
                <span className="step-dot">{s.state === "done" ? <Icon name="check" size={14} /> : i + 1}</span>
                {s.label}
              </li>
            ))}
          </ol>
        )}

        <div className="side-foot">
          <p className="privacy">
            <Icon name="shield" size={16} />
            <span>Your files stay in this browser. Nothing is uploaded.</span>
          </p>
          <button className="side-link" onClick={open}>
            <Icon name="info" />
            Sources and disclaimer
          </button>
          {p.repoUrl && (
            <a className="side-link" href={p.repoUrl} target="_blank" rel="noreferrer">
              <Icon name="code" />
              Source code
            </a>
          )}
          {p.contact?.href && (
            <a className="side-link" href={p.contact.href}>
              <Icon name="external" />
              {p.contact.label}
            </a>
          )}
        </div>
      </aside>

      <div className="main">
        <header className="bar">
          <span className="mark small" aria-hidden="true">
            {p.mark}
          </span>
          <div className="bar-title">
            <h1>{p.title}</h1>
            {p.steps && current >= 0 && (
              <span className="bar-step">
                Step {current + 1} of {p.steps.length}
              </span>
            )}
          </div>
          <div className="bar-actions">{p.actions}</div>
          <button className="icon-btn" onClick={open} aria-label="Sources and disclaimer">
            <Icon name="info" />
          </button>
        </header>

        <div className="strip">
          <span>{p.notice}</span>
          <button className="linkbtn" onClick={open}>
            Details
          </button>
        </div>

        <main id="content" className="content" tabIndex={-1}>
          {p.children}
        </main>
      </div>

      {p.nav && (
        <nav className="tabbar" aria-label="Sections">
          {p.nav.items.map((n) => (
            <button
              key={n.id}
              className={p.nav!.current === n.id ? "tabbar-link active" : "tabbar-link"}
              aria-current={p.nav!.current === n.id ? "page" : undefined}
              onClick={() => p.nav!.onSelect(n.id)}
            >
              <Icon name={n.icon} />
              {n.label}
            </button>
          ))}
        </nav>
      )}

      <dialog
        ref={dlg}
        className="sheet"
        aria-label={p.sourcesTitle}
        onClick={(e) => {
          if (e.target === dlg.current) close();
        }}
      >
        <div className="sheet-body">
          <div className="sheet-head">
            <h2>{p.sourcesTitle}</h2>
            <button className="secondary" onClick={close}>
              Close
            </button>
          </div>
          {p.sources}
        </div>
      </dialog>
    </div>
  );
}
