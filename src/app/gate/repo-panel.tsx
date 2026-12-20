import { type SubmitEvent, useState } from "react";

import { type ScanResponse, ScanResponseSchema } from "@/shared/contracts/api";
import { PRESETS } from "@/shared/presets";

import { postJson } from "./api";
import { ScanResult } from "./scan-result";
import { Button, ErrorNote, Gate } from "./ui";

const FIELD =
  "block w-full min-w-0 rounded-md border-2 border-muted bg-sheet px-3 py-2 placeholder:text-muted";

export function RepoPanel() {
  const [url, setUrl] = useState("");
  const [fileName, setFileName] = useState("src/app/api/example/route.ts");
  const [code, setCode] = useState("");
  const [result, setResult] = useState<ScanResponse>();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string>();

  const run = async (endpoint: string, body: unknown, label?: string) => {
    setRunning(true);
    setError(undefined);
    const reply = await postJson(endpoint, body, ScanResponseSchema);
    if (reply.ok) setResult({ ...reply.data, source: label ?? reply.data.source });
    else {
      setResult(undefined);
      setError(reply.message);
    }
    setRunning(false);
  };

  const submitUrl = (event: SubmitEvent) => {
    event.preventDefault();
    void run("/api/scan/github", { url });
  };
  const submitCode = (event: SubmitEvent) => {
    event.preventDefault();
    void run("/api/scan/code", { files: [{ path: fileName, content: code }] });
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section aria-labelledby="source-title" className="min-w-0">
        <h2 id="source-title" className="text-2xl font-extrabold">
          Check your code
        </h2>
        <p className="mt-2 mb-6 max-w-prose">
          Secrets are masked before any AI sees the code. Nothing you send is stored.
        </p>

        <form onSubmit={submitUrl}>
          <label htmlFor="repo-url" className="mb-1 block font-bold">
            Public GitHub repository
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="repo-url"
              type="url"
              required
              maxLength={300}
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
              }}
              placeholder="https://github.com/owner/repo"
              className={FIELD}
            />
            <Button type="submit" primary disabled={running} className="shrink-0">
              Check repository
            </Button>
          </div>
        </form>

        <h3 className="mt-8 mb-2 font-bold">Or try an example</h3>
        <div className="flex flex-wrap gap-3">
          {PRESETS.map((preset) => (
            <Button
              key={preset.id}
              disabled={running}
              onClick={() => void run("/api/scan/code", { files: preset.files }, preset.name)}
            >
              {preset.name}
            </Button>
          ))}
        </div>

        <details className="mt-6">
          <summary className="min-h-11 cursor-pointer py-2 font-bold">Or paste one file</summary>
          <form onSubmit={submitCode} className="space-y-3">
            <div>
              <label htmlFor="file-name" className="mb-1 block font-bold">
                File name
              </label>
              <input
                id="file-name"
                required
                maxLength={300}
                value={fileName}
                onChange={(event) => {
                  setFileName(event.target.value);
                }}
                className={`${FIELD} font-mono`}
              />
            </div>
            <div>
              <label htmlFor="file-code" className="mb-1 block font-bold">
                Code
              </label>
              <textarea
                id="file-code"
                required
                rows={10}
                spellCheck={false}
                value={code}
                onChange={(event) => {
                  setCode(event.target.value);
                }}
                className={`${FIELD} font-mono text-sm`}
              />
            </div>
            <Button type="submit" primary disabled={running}>
              Check code
            </Button>
          </form>
        </details>
      </section>

      <section aria-labelledby="result-title" aria-busy={running} className="min-w-0">
        <h2 id="result-title" className="mb-4 text-2xl font-extrabold break-words">
          {running ? "Checking…" : (result?.source ?? "Verdict")}
        </h2>
        <Gate card={result?.scorecard} idle="Pick a source to get a verdict." />
        <ErrorNote message={error} />
        {result !== undefined && <ScanResult result={result} />}
      </section>
    </div>
  );
}
