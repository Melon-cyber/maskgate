/** Сигнатуры движков ChatGPT (ADR 0003). Модули их реализуют, app/ и cli/ вызывают. */
import type { ExploitTrace, LabMode, LabScenario } from "./lab";
import type { Engine, ScanReport } from "./scan";
import type { SourceFile } from "./source";

export type ScannerDeps = Readonly<{
  /** Для живых запросов к registry.npmjs.org и pypi.org. */
  fetch: typeof fetch;
}>;

export type Scanner = Readonly<{
  engine: Engine;
  /** Маскировка → детекторы → реестры → вердикт. Не бросает из-за сети: UNVERIFIED_NETWORK. */
  scan: (files: readonly SourceFile[], deps: ScannerDeps) => Promise<ScanReport>;
}>;

/** Отправка запроса лаборатории: app/ передаёт сюда обработчик настоящего роута. */
export type LabSend = (request: Request) => Promise<Response>;

export type LabDeps = Readonly<{
  send: LabSend;
  /** Origin сайта, например https://maskgate.example: из него строятся URL запроса и curl. */
  origin: string;
}>;

export type ExploitLab = Readonly<{
  engine: Engine;
  scenario: LabScenario;
  /** Обработчик GET /api/sandbox/invoices/[id]. */
  handleInvoice: (request: Request, invoiceId: string, mode: LabMode) => Promise<Response>;
  /** Запрос Bob к инвойсу Alice в уязвимом режиме; null — только у заглушки. */
  attack: (deps: LabDeps) => Promise<ExploitTrace | null>;
  /** ТА ЖЕ атака в режиме patched; null — только у заглушки. */
  verifyPatch: (deps: LabDeps) => Promise<ExploitTrace | null>;
}>;
