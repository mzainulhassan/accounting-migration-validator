import { useState } from "react";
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
      <label className="drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); void read(e.dataTransfer.files[0]); }}>
        <input type="file" accept=".csv,.xlsx,.txt" aria-label={`${label} file`} onChange={(e) => void read(e.target.files?.[0])} />
        <span>{file ? `${file.name} (${file.table.rows.length} rows)` : "Drop a file here or click to browse"}</span>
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
      <section className="card hero">
        <h2>See it in 10 seconds</h2>
        <p>Load fake exports from an "old" and a "new" system with typical migration mistakes, and see how they are found.</p>
        <div className="row">
          <button onClick={() => onDemo("invoices-old.csv", "invoices-new.csv", "invoices")}>Demo: open invoices</button>
          <button className="secondary" onClick={() => onDemo("trial-balance-old.csv", "trial-balance-new.csv", "trial")}>Demo: trial balance</button>
        </div>
      </section>
      <section className="card">
        <h2>1. Choose the two exports</h2>
        <p>
          Export the same report from the old and the new system (open invoices, trial balance, customer balances...). CSV or Excel
          (.xlsx), first row = column names. Files are read in your browser and never uploaded.
        </p>
        <div className="two">
          <Drop label="Old system export" file={oldFile} onFile={onOld} />
          <Drop label="New system export" file={newFile} onFile={onNew} />
        </div>
        <label className="inline-label">
          What kind of report is it?{" "}
          <select value={preset} onChange={(e) => onPreset(e.target.value)} aria-label="Report type">
            {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <span className="muted small"> {PRESETS.find((p) => p.id === preset)?.description}</span>
        </label>
        <div className="row">
          <button disabled={!oldFile || !newFile} onClick={onContinue}>Continue</button>
          <a className="linkbtn" href={`${base}samples/invoices-old.csv`} download>Sample old file</a>
          <a className="linkbtn" href={`${base}samples/invoices-new.csv`} download>Sample new file</a>
        </div>
      </section>
    </>
  );
}
