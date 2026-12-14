import { useState } from "react";
import { CONFIG } from "./config";
import { detect } from "./engine/detect";
import { compare } from "./engine/compare";
import { DEFAULT_OPTIONS, type Config, type Result } from "./engine/types";
import { DISCLAIMER } from "./export/exports";
import { parseCsvText } from "./parsers/parseFile";
import { SetupStep } from "./ui/SetupStep";
import { ResultsStep } from "./ui/ResultsStep";
import { StartStep, type Loaded } from "./ui/StartStep";
import { Shell, type Step } from "./ui/Shell";

type Stage = "start" | "setup" | "results";

function configFor(o: Loaded, n: Loaded, preset: string): Config {
  const d = detect(o.table, n.table, preset);
  return { oldKey: d.oldKey, newKey: d.newKey, amounts: d.amounts, texts: d.texts, opts: DEFAULT_OPTIONS };
}

export function App() {
  const [stage, setStage] = useState<Stage>("start");
  const [oldFile, setOld] = useState<Loaded | null>(null);
  const [newFile, setNew] = useState<Loaded | null>(null);
  const [preset, setPreset] = useState("generic");
  const [config, setConfig] = useState<Config | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  const run = (o: Loaded, n: Loaded, c: Config) => {
    try {
      setResult(compare(o.table, n.table, c));
      setError("");
      setStage("results");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not compare these files.");
    }
  };

  const goSetup = () => {
    if (!oldFile || !newFile) return;
    setConfig(configFor(oldFile, newFile, preset));
    setStage("setup");
  };

  const demo = async (oldName: string, newName: string, presetId: string) => {
    const get = async (name: string): Promise<Loaded> => {
      const res = await fetch(`${import.meta.env.BASE_URL}samples/${name}`);
      if (!res.ok) throw new Error(`Sample ${name} not found.`);
      const t = parseCsvText(await res.text());
      return { name, table: { headers: t.headers, rows: t.rows } };
    };
    try {
      const [o, n] = await Promise.all([get(oldName), get(newName)]);
      const c = configFor(o, n, presetId);
      setOld(o);
      setNew(n);
      setPreset(presetId);
      setConfig(c);
      run(o, n, c);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the demo.");
    }
  };

  const at = stage === "start" ? 0 : stage === "setup" ? 1 : 2;
  const labels = ["Choose the exports", "Set up the comparison", "Review the findings"];
  const steps: Step[] = labels.map((label, i) => ({ label, state: i < at ? "done" : i === at ? "current" : "todo" }));

  return (
    <Shell
      name="Migration Validator"
      mark="MV"
      tagline="Old export against new export"
      steps={steps}
      title={labels[at]}
      notice="Compares the two files you give it, nothing more. It is not an audit."
      sourcesTitle="What this tool does and does not do"
      sources={<p>{DISCLAIMER}</p>}
      repoUrl={CONFIG.repoUrl}
      contact={CONFIG.contact.href ? { href: CONFIG.contact.href, label: CONFIG.contact.label } : undefined}
    >
      {error && <p className="notice error-text" role="alert">{error}</p>}
      {stage === "start" && (
        <StartStep oldFile={oldFile} newFile={newFile} preset={preset} onOld={setOld} onNew={setNew} onPreset={setPreset} onContinue={goSetup} onDemo={(a, b, p) => void demo(a, b, p)} />
      )}
      {stage === "setup" && oldFile && newFile && config && (
        <SetupStep oldName={oldFile.name} newName={newFile.name} oldT={oldFile.table} newT={newFile.table} preset={preset} config={config} onChange={setConfig} onRun={() => run(oldFile, newFile, config)} onBack={() => setStage("start")} />
      )}
      {stage === "results" && oldFile && newFile && config && result && (
        <ResultsStep result={result} config={config} oldName={oldFile.name} newName={newFile.name} onSetup={() => setStage("setup")} onStart={() => { setStage("start"); setResult(null); setOld(null); setNew(null); }} />
      )}
    </Shell>
  );
}
