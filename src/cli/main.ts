import { scanner } from "@/modules/scanner";

import { listFiles, readSource } from "./files";
import { runCli } from "./scan-command";

process.exitCode = await runCli(process.argv.slice(2), {
  listFiles,
  readFile: readSource,
  scanner,
  fetch,
  out: (text) => {
    console.log(text);
  },
  err: (text) => {
    console.error(text);
  },
});
