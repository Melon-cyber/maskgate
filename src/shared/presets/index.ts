/** Три встроенных примера для вкладки Repo & Code Gate. Все секреты вымышлены. */
import type { SourceFile } from "../contracts/source";

export type Preset = Readonly<{
  id: "vibe-saas" | "slopsquatted" | "clean";
  name: string;
  files: readonly SourceFile[];
}>;

// Собран из частей, чтобы сканеры секретов GitHub не приняли пример за настоящий ключ.
const FAKE_SERVICE_KEY = [
  "eyJhbGciOiJIUzI1NiJ9",
  "eyJyb2xlIjoiZGVtbyJ9",
  "bm90LWEtcmVhbC1rZXk",
].join(".");

const pkg = (name: string, dependencies: Readonly<Record<string, string>>): SourceFile => ({
  path: "package.json",
  content: `${JSON.stringify({ name, private: true, dependencies }, null, 2)}\n`,
});

export const PRESETS: readonly Preset[] = [
  {
    id: "vibe-saas",
    name: "Vibe-coded SaaS",
    files: [
      pkg("vibe-saas", { next: "^16.0.0", zod: "^4.0.0" }),
      {
        path: "src/lib/supabase.ts",
        content: `import { createClient } from "@supabase/supabase-js";

const SUPABASE_SERVICE_ROLE_KEY = "${FAKE_SERVICE_KEY}";

export const db = createClient("https://demo.supabase.co", SUPABASE_SERVICE_ROLE_KEY);
`,
      },
      {
        path: "src/app/api/invoices/[id]/route.ts",
        content: `import { db } from "@/lib/supabase";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data } = await db.from("invoices").select("*").eq("id", id).single();
  return Response.json(data);
}
`,
      },
      {
        path: "supabase/migrations/0001_invoices.sql",
        content: `CREATE TABLE invoices (id text PRIMARY KEY, owner_id uuid NOT NULL, amount int NOT NULL);
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read invoices" ON invoices FOR SELECT USING (true);
`,
      },
    ],
  },
  {
    id: "slopsquatted",
    name: "Slopsquatted app",
    files: [
      pkg("slopsquatted-app", { zod: "^4.0.0", "next-vibe-auth-shield-999": "^1.0.0" }),
      { path: "requirements.txt", content: "fastapi\npy-ai-magic-guard-999\n" },
    ],
  },
  {
    id: "clean",
    name: "Clean app",
    files: [
      pkg("clean-app", { zod: "^4.0.0" }),
      {
        path: "src/app/api/invoices/[id]/route.ts",
        content: `import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession(request);
  if (session === null) return Response.json({ error: "unauthorized" }, { status: 401 });
  const invoice = await db.invoices.findById((await params).id);
  if (invoice === null) return Response.json({ error: "not_found" }, { status: 404 });
  if (invoice.ownerId !== session.userId) return Response.json({ error: "forbidden" }, { status: 403 });
  return Response.json(invoice);
}
`,
      },
      {
        path: "supabase/migrations/0001_invoices.sql",
        content: `CREATE TABLE invoices (id text PRIMARY KEY, owner_id uuid NOT NULL, amount int NOT NULL);
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own invoices" ON invoices FOR SELECT USING (owner_id = auth.uid());
`,
      },
    ],
  },
];
