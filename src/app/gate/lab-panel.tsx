import { useState } from "react";

import { type ExploitStatus, type LabResponse, LabResponseSchema } from "@/shared/contracts/lab";

import { postJson } from "./api";
import { TraceView } from "./trace-view";
import { Button, CodeBlock, ErrorNote, Gate } from "./ui";

export type LabInfo = Readonly<{
  attacker: string;
  victim: string;
  invoiceId: string;
  bugs: readonly Readonly<{ title: string; detail: string }>[];
  connected: boolean;
}>;

type Stage = "attack" | "verify";

const ENDPOINT: Readonly<Record<Stage, string>> = {
  attack: "/api/lab/attack",
  verify: "/api/lab/verify-patch",
};

const STATUS: Readonly<Record<ExploitStatus, Readonly<{ text: string; look: string }>>> = {
  EXPLOIT_PROVEN: { text: "EXPLOIT PROVEN", look: "bg-stop" },
  PATCH_VERIFIED: { text: "PATCH VERIFIED", look: "bg-go" },
  NOT_PROVEN: { text: "NOT PROVEN", look: "bg-warn" },
};

export function LabPanel({ info }: Readonly<{ info: LabInfo }>) {
  const [result, setResult] = useState<LabResponse>();
  const [running, setRunning] = useState<Stage>();
  const [error, setError] = useState<string>();

  const run = async (stage: Stage) => {
    setRunning(stage);
    setError(undefined);
    const reply = await postJson(ENDPOINT[stage], {}, LabResponseSchema);
    if (reply.ok) setResult(reply.data);
    else setError(reply.message);
    setRunning(undefined);
  };

  const trace = result?.trace ?? undefined;
  const status = trace === undefined ? undefined : STATUS[trace.status];

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <section aria-labelledby="lab-title" className="min-w-0">
        <h2 id="lab-title" className="text-2xl font-extrabold">
          Can {info.attacker} open {info.victim}&apos;s invoice?
        </h2>
        <p className="mt-2 mb-6 max-w-prose">
          VibeInvoices is a small demo app with two customers. {info.attacker} signs in with a valid
          account and asks for invoice <code className="font-mono">{info.invoiceId}</code>, which
          belongs to {info.victim}.
        </p>
        <Gate card={result?.gate} idle="The gate stays down until an attack has been run." />
        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            primary={trace?.status !== "EXPLOIT_PROVEN"}
            disabled={running !== undefined}
            onClick={() => void run("attack")}
          >
            {running === "attack" ? "Attacking…" : "Launch AI Attack"}
          </Button>
          <Button
            primary={trace?.status === "EXPLOIT_PROVEN"}
            disabled={running !== undefined || trace === undefined}
            onClick={() => void run("verify")}
          >
            {running === "verify" ? "Attacking again…" : "Apply Patch & Re-Attack"}
          </Button>
          {result !== undefined && (
            <Button
              disabled={running !== undefined}
              onClick={() => {
                setResult(undefined);
                setError(undefined);
              }}
            >
              Reset Lab
            </Button>
          )}
        </div>
        <ErrorNote message={error} />
        {!info.connected && (
          <p className="mt-4 max-w-prose font-bold text-warn">
            The exploit engine is not connected in this build, so attacks return no evidence.
          </p>
        )}
      </section>

      <section aria-labelledby="evidence-title" className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <h2 id="evidence-title" className="text-2xl font-extrabold">
            Evidence
          </h2>
          {status !== undefined && (
            <span className={`rounded-md px-3 py-1 font-bold text-sheet ${status.look}`}>
              {status.text}
            </span>
          )}
        </div>
        {trace === undefined ? (
          <div className="max-w-prose">
            <p>
              The request, the server&apos;s answer, a curl command and a test will appear here.
              These bugs are planted in the app:
            </p>
            <dl className="mt-4 space-y-3">
              {info.bugs.map((bug) => (
                <div key={bug.title}>
                  <dt className="font-bold">{bug.title}</dt>
                  <dd>{bug.detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <div className="space-y-5">
            <TraceView trace={trace} />
            {result?.patchDiff != null && <CodeBlock label="Patch" code={result.patchDiff} />}
          </div>
        )}
      </section>
    </div>
  );
}
