import { useState } from "react";
import { Icon } from "./icons";
import { PRESETS } from "../engine/detect";
import { parseFile } from "../parsers/parseFile";
import type { Table } from "../engine/types";

export interface Loaded {
  name: string;
  table: Table;
}

interface Props {
  oldFile: Loaded | null;
  newFile: Loaded | null;
  preset: string;
  onOld: (f: Loaded | null) => void;
  onNew: (f: Loaded | null) => void;
  onPreset: (id: string) => void;
  onContinue: () => void;
  onDemo: (oldName: string, newName: string, preset: string) => void;
}

function Drop({ label, file, onFile }: { label: string; file: Loaded | null; onFile: (f: Loaded | null) => void }) {
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const read = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    try {
      const table = await parseFile(f);
      if (table.rows.length === 0) throw new Error("No data rows found. The first row must contain column headers.");
      onFile({ name: f.name, table });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this file.");
    }
  };
  return (
    <div className="dropcol">
      <h3>{label}</h3>
      <label
        className={`drop${over ? " over" : ""}${file ? " filled" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void read(e.dataTransfer.files[0]); }}
      >
        <input type="file" accept=".csv,.xlsx,.txt" aria-label={`${label} file`} onChange={(e) => void read(e.target.files?.[0])} />
        <Icon name={file ? "file" : "upload"} size={26} />
        <strong>{file ? file.name : "Drop a file, or browse"}</strong>
        <span>{file ? `${file.table.rows.length} rows read` : "CSV or Excel (.xlsx)"}</span>
      </label>
      {file && <button className="linkbtn" onClick={() => onFile(null)}>Remove</button>}
      {error && <p className="error-text" role="alert">{error}</p>}
    </div>
  );
}

export function StartStep({ oldFile, newFile, preset, onOld, onNew, onPreset, onContinue, onDemo }: Props) {
  const base = import.meta.env.BASE_URL;
  return (
    <>
      <div className="page-head">
        <h2>Did everything make it across?</h2>
        <p>
          Export the same report from the old and the new accounting system. This finds records that went missing, appeared
          from nowhere or were duplicated, and amounts that changed, then shows how the old total becomes the new one.
        </p>
      </div>

      <div className="start-grid">
        <section className="card" aria-labelledby="choose">
          <h2 id="choose">The two exports</h2>
          <p>Open invoices, trial balance, customer balances... CSV or Excel, first row = column names. Read in your browser, never uploaded.</p>
          <div className="two" style={{ marginTop: 14 }}>
            <Drop label="Old system" file={oldFile} onFile={onOld} />
            <Drop label="New system" file={newFile} onFile={onNew} />
          </div>
          <label className="inline-label">
            <strong>What kind of report is it?</strong>
            <select value={preset} onChange={(e) => onPreset(e.target.value)} aria-label="Report type" style={{ display: "block", marginTop: 6 }}>
              {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <span className="muted small">{PRESETS.find((p) => p.id === preset)?.description}</span>
          </label>
          <div className="actions">
            <span className="spacer" />
            <button disabled={!oldFile || !newFile} onClick={onContinue}>Continue</button>
          </div>
        </section>

        <section className="card" aria-labelledby="try">
          <h2 id="try">No files handy?</h2>
          <p>Try it with made-up exports that contain typical migration mistakes.</p>
          <div className="samples">
            <button className="sample primary" onClick={() => onDemo("invoices-old.csv", "invoices-new.csv", "invoices")}>
              <strong>Demo: open invoices</strong>
              <span>Missing, extra, duplicate and changed records</span>
            </button>
            <button className="sample" onClick={() => onDemo("trial-balance-old.csv", "trial-balance-new.csv", "trial")}>
              <strong>Demo: trial balance</strong>
              <span>Account balances that do not tie out</span>
            </button>
          </div>
          <div className="links">
            <a href={`${base}samples/invoices-old.csv`} download>Sample old file</a>
            <a href={`${base}samples/invoices-new.csv`} download>Sample new file</a>
          </div>
        </section>
      </div>
    </>
  );
}
