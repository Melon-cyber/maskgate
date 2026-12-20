"use client";

import { type LabInfo, LabPanel } from "./lab-panel";
import { RepoPanel } from "./repo-panel";
import { Tabs } from "./tabs";

export function AppShell({ lab }: Readonly<{ lab: LabInfo }>) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
      <header className="mb-8">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">MaskGate</h1>
        <p className="mt-1 text-lg text-muted">
          Breaks into AI-written code, patches it, then tries again.
        </p>
      </header>
      <Tabs
        label="MaskGate tools"
        items={[
          { id: "lab", label: "Live Exploit Lab", content: <LabPanel info={lab} /> },
          { id: "repo", label: "Repo & Code Gate", content: <RepoPanel /> },
        ]}
      />
    </main>
  );
}
