import { exploitLab } from "@/modules/exploit_lab";

import { AppShell } from "./gate/app-shell";

export default function Page() {
  // В браузер уходит только описание сценария: сам движок остаётся на сервере.
  const { attacker, victim, invoiceId, bugs } = exploitLab.scenario;
  return (
    <AppShell
      lab={{ attacker, victim, invoiceId, bugs, connected: exploitLab.engine === "live" }}
    />
  );
}
