/** Публичный интерфейс модуля scanner. Детерминированный слой: маскировка, детекторы, реестры, вердикт. */
import type { Scanner } from "@/shared/contracts/engines";

import { scan } from "./service";

export const scanner: Scanner = { engine: "live", scan };
