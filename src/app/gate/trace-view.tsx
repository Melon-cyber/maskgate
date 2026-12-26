/** Доказательство: что отправили, что ответил сервер и как это повторить. */
import type { ExploitTrace } from "@/shared/contracts/lab";

import { CopyButton } from "./copy-button";
import { CodeBlock } from "./ui";

const headerLines = (headers: Readonly<Record<string, string>>): readonly string[] =>
  Object.entries(headers).map(([name, value]) => `${name}: ${value}`);

function prettyBody(body: string): string {
  try {
    return JSON.stringify(JSON.parse(body) as unknown, null, 2);
  } catch {
    return body;
  }
}

export function TraceView({ trace }: Readonly<{ trace: ExploitTrace }>) {
  const { request, response } = trace.exchange;
  return (
    <>
      <CodeBlock
        label="Request"
        code={[`${request.method} ${request.url}`, ...headerLines(request.headers)].join("\n")}
      />
      <CodeBlock
        label={`Response ${String(response.status)}`}
        code={[...headerLines(response.headers), "", prettyBody(response.body)].join("\n").trim()}
      />
      <div>
        <CodeBlock label="Repeat it with curl" code={trace.curl} />
        <CopyButton text={trace.curl} label="Copy curl" />
      </div>
      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-bold">Vitest regression test</summary>
        <CodeBlock label="Fails before the patch, passes after" code={trace.vitestTest} />
      </details>
    </>
  );
}
