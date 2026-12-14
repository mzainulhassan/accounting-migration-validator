import { useState } from "react";
import { PRESETS, detect } from "../engine/detect";
import type { Config, Table } from "../engine/types";
import type { DecimalStyle } from "../engine/numbers";

interface Props {
  oldName: string;
  newName: string;
  oldT: Table;
  newT: Table;
  preset: string;
  config: Config;
  onChange: (c: Config) => void;
  onRun: () => void;
  onBack: () => void;
}

function ColSelect({ headers, value, onChange, label }: { headers: string[]; value: string; onChange: (v: string) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">(choose)</option>
      {headers.map((h) => <option key={h} value={h}>{h}</option>)}
    </select>
  );
}

export function SetupStep({ oldName, newName, oldT, newT, preset, config, onChange, onRun, onBack }: Props) {
  const [presetId, setPresetId] = useState(preset);
  const set = (patch: Partial<Config>) => onChange({ ...config, ...patch });
  const setOpt = (patch: Partial<Config["opts"]>) => onChange({ ...config, opts: { ...config.opts, ...patch } });
  const ready = config.oldKey.every(Boolean) && config.newKey.every(Boolean) && config.oldKey.length > 0 && config.amounts.every((a) => a.old && a.new) && config.texts.every((t) => t.old && t.new);

  const redetect = () => {
    const d = detect(oldT, newT, presetId);
    set({ oldKey: d.oldKey, newKey: d.newKey, amounts: d.amounts, texts: d.texts });
  };

  return (
    <>
    <div className="page-head">
      <h2>Tell it what to compare</h2>
      <p>
        Old: <strong>{oldName}</strong> ({oldT.rows.length} rows). New: <strong>{newName}</strong> ({newT.rows.length} rows). The columns were
        guessed from the data. Check them, they decide the result.
      </p>
    </div>
    <section className="card">
      <div className="row">
        <select value={presetId} onChange={(e) => setPresetId(e.target.value)} aria-label="Report type">
          {PRESETS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button className="secondary" onClick={redetect}>Guess the columns again</button>
      </div>

      <h3>Key: what identifies one record</h3>
      <p className="muted small">The invoice number, account code or customer code. Records are matched on this. Use two columns if one is not unique on its own.</p>
      {config.oldKey.map((_, i) => (
        <div className="pairrow" key={i}>
          <ColSelect label={`Old key column ${i + 1}`} headers={oldT.headers} value={config.oldKey[i]} onChange={(v) => set({ oldKey: config.oldKey.map((x, j) => (j === i ? v : x)) })} />
          <span aria-hidden className="muted">to</span>
          <ColSelect label={`New key column ${i + 1}`} headers={newT.headers} value={config.newKey[i]} onChange={(v) => set({ newKey: config.newKey.map((x, j) => (j === i ? v : x)) })} />
          {config.oldKey.length > 1 && <button className="secondary" onClick={() => set({ oldKey: config.oldKey.filter((_, j) => j !== i), newKey: config.newKey.filter((_, j) => j !== i) })}>Remove</button>}
        </div>
      ))}
      {config.oldKey.length < 3 && <button className="secondary" onClick={() => set({ oldKey: [...config.oldKey, ""], newKey: [...config.newKey, ""] })}>Add a key column</button>}

      <h3>Amounts to compare</h3>
      <p className="muted small">Totals, balances, debit and credit. Summed per key, compared to the cent.</p>
      {config.amounts.map((a, i) => (
        <div className="pairrow" key={i}>
          <ColSelect label={`Old amount column ${i + 1}`} headers={oldT.headers} value={a.old} onChange={(v) => set({ amounts: config.amounts.map((x, j) => (j === i ? { ...x, old: v, label: x.label || v } : x)) })} />
          <span aria-hidden className="muted">to</span>
          <ColSelect label={`New amount column ${i + 1}`} headers={newT.headers} value={a.new} onChange={(v) => set({ amounts: config.amounts.map((x, j) => (j === i ? { ...x, new: v } : x)) })} />
          <input aria-label={`Name for amount ${i + 1}`} value={a.label} onChange={(e) => set({ amounts: config.amounts.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} />
          <button className="secondary" onClick={() => set({ amounts: config.amounts.filter((_, j) => j !== i) })}>Remove</button>
        </div>
      ))}
      <button className="secondary" onClick={() => set({ amounts: [...config.amounts, { old: "", new: "", label: "" }] })}>Add an amount column</button>

      <h3>Text and dates to compare (optional)</h3>
      {config.texts.map((t, i) => (
        <div className="pairrow" key={i}>
          <ColSelect label={`Old text column ${i + 1}`} headers={oldT.headers} value={t.old} onChange={(v) => set({ texts: config.texts.map((x, j) => (j === i ? { ...x, old: v, label: x.label || v } : x)) })} />
          <span aria-hidden className="muted">to</span>
          <ColSelect label={`New text column ${i + 1}`} headers={newT.headers} value={t.new} onChange={(v) => set({ texts: config.texts.map((x, j) => (j === i ? { ...x, new: v } : x)) })} />
          <select aria-label={`Kind of column ${i + 1}`} value={t.kind} onChange={(e) => set({ texts: config.texts.map((x, j) => (j === i ? { ...x, kind: e.target.value as "text" | "date" } : x)) })}>
            <option value="text">Text</option>
            <option value="date">Date</option>
          </select>
          <button className="secondary" onClick={() => set({ texts: config.texts.filter((_, j) => j !== i) })}>Remove</button>
        </div>
      ))}
      <button className="secondary" onClick={() => set({ texts: [...config.texts, { old: "", new: "", label: "", kind: "text" }] })}>Add a text or date column</button>

      <h3>Matching rules</h3>
      <div className="form-grid">
        <label className="check"><input type="checkbox" checked={config.opts.ignoreCase} onChange={(e) => setOpt({ ignoreCase: e.target.checked })} /> Ignore upper and lower case</label>
        <label className="check"><input type="checkbox" checked={config.opts.ignorePunctuation} onChange={(e) => setOpt({ ignorePunctuation: e.target.checked })} /> Ignore spaces and punctuation in keys (INV-12 = INV12)</label>
        <label className="check"><input type="checkbox" checked={config.opts.stripLeadingZeros} onChange={(e) => setOpt({ stripLeadingZeros: e.target.checked })} /> Ignore leading zeros (INV-0012 = INV-12)</label>
        <label className="check"><input type="checkbox" checked={config.opts.dayFirst} onChange={(e) => setOpt({ dayFirst: e.target.checked })} /> Dates like 04/03/2026 are day first</label>
        <label>
          Rounding tolerance
          <input type="number" min="0" step="0.01" value={config.opts.tolerance} onChange={(e) => setOpt({ tolerance: Math.max(0, Number(e.target.value) || 0) })} />
        </label>
        <label>
          Number format
          <select value={config.opts.decimal} onChange={(e) => setOpt({ decimal: e.target.value as DecimalStyle })}>
            <option value="auto">Automatic (asks if unclear)</option>
            <option value="dot">1,234.56 (dot for decimals)</option>
            <option value="comma">1.234,56 (comma for decimals)</option>
          </select>
        </label>
      </div>

      <div className="actions">
        <button className="secondary" onClick={onBack}>Back</button>
        {!ready && <span className="muted small">Choose a column for every row, or remove the empty row.</span>}
        <span className="spacer" />
        <button disabled={!ready} onClick={onRun}>Compare</button>
      </div>
    </section>
    </>
  );
}
