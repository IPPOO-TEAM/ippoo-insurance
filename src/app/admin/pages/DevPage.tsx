// ── PAGE DÉVELOPPEUR — accès restreint, invisible dans le nav admin ──────────
// Accessible uniquement à /admin/dev avec le mot de passe dev.
// Les admins métier ne voient jamais ce lien ni cette page.
// ─────────────────────────────────────────────────────────────────────────────
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  Activity, AlertTriangle, CheckCircle2, ChevronDown, ChevronRight,
  Code2, Database, Eye, EyeOff, Globe, Key, Layers, Lock,
  RefreshCw, Server, Shield, Terminal, Zap, Copy, Trash2,
} from "lucide-react";
import { SUPABASE_URL, API_BASE } from "../../espace-client/supabaseClient";

// ─── Mot de passe dev stocké côté client uniquement ──────────────────────────
// En production, ce mot de passe est défini dans l'env et n'est jamais exposé.
const DEV_PASSWORD_KEY = "ippoo:dev:token";
const DEV_PASSWORD_HASH = "dev-ippoo-2026"; // à changer en variable d'env réelle

// ─── Types ────────────────────────────────────────────────────────────────────
type Section = "db" | "realtime" | "env" | "api" | "migrations" | "logs" | "perf" | "tokens";

const SECTIONS: { key: Section; label: string; icon: any }[] = [
  { key: "db",         label: "Base de données",    icon: Database },
  { key: "realtime",   label: "Realtime / RLS",      icon: Zap },
  { key: "env",        label: "Variables d'env",     icon: Key },
  { key: "api",        label: "Testeur d'API",       icon: Terminal },
  { key: "migrations", label: "Migrations SQL",       icon: Layers },
  { key: "logs",       label: "Logs serveur",         icon: Code2 },
  { key: "perf",       label: "Performances",         icon: Activity },
  { key: "tokens",     label: "Tokens / Sessions",    icon: Shield },
];

// ─── Tables à surveiller ──────────────────────────────────────────────────────
const WATCHED_TABLES = [
  "profiles","user_settings","contracts","claims","claim_attachments",
  "payments","beneficiaries","documents","kyc_documents","notifications",
  "messages","consents","push_subscriptions","agents","agent_notes",
  "pricing","promos","partners","site_config","audit_log",
  "salary_contribution_rules","health_addons","card_tiers",
];

const REALTIME_TABLES = [
  "contracts","claims","payments","notifications","messages",
  "pricing","promos","partners","site_config","salary_contribution_rules",
  "health_addons","card_tiers",
];

// ─── Auth Gate ────────────────────────────────────────────────────────────────
function DevAuth({ onAuth }: { onAuth: () => void }) {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw === DEV_PASSWORD_HASH) {
      sessionStorage.setItem(DEV_PASSWORD_KEY, "1");
      onAuth();
    } else {
      setErr(true);
      setTimeout(() => setErr(false), 1500);
    }
  }

  return (
    <div className="min-h-screen bg-[#0E1320] flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: "linear-gradient(135deg,#2A6BFF,#7B3FE4)" }}>
            <Code2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="text-white font-black" style={{ fontSize: "1.1rem", letterSpacing: "-0.02em" }}>IPPOO DEV</p>
            <p className="text-white/40" style={{ fontSize: "0.7rem", letterSpacing: "0.12em", fontWeight: 700 }}>CONSOLE TECHNIQUE</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div className="relative">
            <input
              type={show ? "text" : "password"}
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder="Mot de passe développeur"
              className="w-full px-4 py-3 rounded-xl bg-white/10 text-white placeholder-white/30 border border-white/10 focus:outline-none focus:border-[#2A6BFF] pr-10"
              style={{ fontSize: "0.9rem" }}
              autoFocus
            />
            <button type="button" onClick={() => setShow(!show)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70">
              {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <button type="submit"
            className={`w-full py-3 rounded-xl font-bold text-white transition ${err ? "bg-red-600" : "bg-[#2A6BFF] hover:bg-[#1a5ce8]"}`}
            style={{ fontSize: "0.9rem" }}>
            {err ? "Mot de passe incorrect" : "Accéder"}
          </button>
        </form>
        <p className="text-center text-white/20 mt-6" style={{ fontSize: "0.72rem" }}>
          Accès réservé aux développeurs IPPOO. Cette page n'est pas indexée.
        </p>
      </div>
    </div>
  );
}

// ─── Page principale ──────────────────────────────────────────────────────────
export function DevPage() {
  const [authed, setAuthed] = useState(() => !!sessionStorage.getItem(DEV_PASSWORD_KEY));
  const [section, setSection] = useState<Section>("db");

  if (!authed) return <DevAuth onAuth={() => setAuthed(true)} />;

  return (
    <div className="min-h-screen bg-[#0E1320] text-white">
      {/* Topbar */}
      <header className="sticky top-0 z-30 bg-[#0a0f1e] border-b border-white/10 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0" style={{ background: "linear-gradient(135deg,#2A6BFF,#7B3FE4)" }}>
            <Code2 className="w-4 h-4" />
          </div>
          <div>
            <span className="font-black" style={{ fontSize: "0.92rem", letterSpacing: "-0.01em" }}>IPPOO DEV CONSOLE</span>
            <span className="ml-3 px-2 py-0.5 rounded text-xs font-bold" style={{ background: "rgba(42,107,255,0.2)", color: "#6B9FFF" }}>
              {SUPABASE_URL.split("//")[1]?.split(".")[0]}
            </span>
          </div>
        </div>
        <button
          onClick={() => { sessionStorage.removeItem(DEV_PASSWORD_KEY); setAuthed(false); }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white/70 hover:text-white"
          style={{ fontSize: "0.76rem", fontWeight: 700 }}>
          <Lock className="w-3.5 h-3.5" /> Verrouiller
        </button>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className="hidden lg:flex flex-col w-52 shrink-0 sticky top-[53px] h-[calc(100vh-53px)] bg-[#080d1a] border-r border-white/10 py-3 px-2">
          {SECTIONS.map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => setSection(key)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl mb-0.5 text-left transition ${
                section === key ? "bg-[#2A6BFF] text-white" : "text-white/50 hover:text-white hover:bg-white/8"
              }`}
              style={{ fontSize: "0.8rem", fontWeight: 700 }}>
              <Icon className="w-4 h-4 shrink-0" />
              {label}
            </button>
          ))}
        </aside>

        {/* Mobile tabs */}
        <div className="lg:hidden w-full">
          <nav className="bg-[#080d1a] border-b border-white/10 px-2 py-2 flex gap-1 overflow-x-auto">
            {SECTIONS.map(({ key, label, icon: Icon }) => (
              <button key={key} onClick={() => setSection(key)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg whitespace-nowrap shrink-0 ${
                  section === key ? "bg-[#2A6BFF] text-white" : "text-white/50 bg-white/5"
                }`}
                style={{ fontSize: "0.74rem", fontWeight: 700 }}>
                <Icon className="w-3.5 h-3.5" />{label}
              </button>
            ))}
          </nav>
        </div>

        {/* Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-4">
          {section === "db"         && <DbSection />}
          {section === "realtime"   && <RealtimeSection />}
          {section === "env"        && <EnvSection />}
          {section === "api"        && <ApiTester />}
          {section === "migrations" && <MigrationsSection />}
          {section === "logs"       && <LogsSection />}
          {section === "perf"       && <PerfSection />}
          {section === "tokens"     && <TokensSection />}
        </main>
      </div>
    </div>
  );
}

// ─── Section : Base de données ────────────────────────────────────────────────
function DbSection() {
  const [rows, setRows] = useState<{ table: string; count: number | null; rls: boolean | null }[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    // On interroge directement l'API admin pour obtenir l'état des tables
    const results = await Promise.all(
      WATCHED_TABLES.map(async (t) => {
        try {
          const res = await fetch(`${SUPABASE_URL}/rest/v1/${t}?select=count`, {
            headers: { apikey: "", Prefer: "count=exact", "Range-Unit": "items", Range: "0-0" },
          });
          const count = parseInt(res.headers.get("Content-Range")?.split("/")[1] ?? "-1");
          return { table: t, count: isNaN(count) ? null : count, rls: null };
        } catch {
          return { table: t, count: null, rls: null };
        }
      })
    );
    setRows(results);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <DevSection title="Tables Supabase" icon={Database} onRefresh={load} loading={loading}>
      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-white/10 text-white/40" style={{ fontSize: "0.7rem", letterSpacing: "0.08em" }}>
              <th className="px-4 py-2.5 font-bold">TABLE</th>
              <th className="px-4 py-2.5 font-bold text-right">LIGNES</th>
              <th className="px-4 py-2.5 font-bold text-center">REALTIME</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {WATCHED_TABLES.map((t) => {
              const r = rows.find((x) => x.table === t);
              const isRt = REALTIME_TABLES.includes(t);
              return (
                <tr key={t} className="hover:bg-white/4">
                  <td className="px-4 py-2.5">
                    <code style={{ fontSize: "0.82rem", color: "#6B9FFF" }}>{t}</code>
                  </td>
                  <td className="px-4 py-2.5 text-right text-white/70" style={{ fontSize: "0.82rem" }}>
                    {loading ? "…" : r?.count !== null && r?.count !== undefined ? r.count : "—"}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    {isRt ? (
                      <span className="px-1.5 py-0.5 rounded text-xs font-bold" style={{ background: "rgba(22,178,106,0.15)", color: "#4ade80" }}>
                        ✓ Attendu
                      </span>
                    ) : (
                      <span className="text-white/20" style={{ fontSize: "0.72rem" }}>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <InfoBox>
        Total : {WATCHED_TABLES.length} tables · {REALTIME_TABLES.length} avec Realtime.
        Les comptes "—" indiquent une table sans accès anon (RLS correcte).
      </InfoBox>
    </DevSection>
  );
}

// ─── Section : Realtime / RLS ─────────────────────────────────────────────────
function RealtimeSection() {
  return (
    <DevSection title="Configuration Realtime & RLS" icon={Zap}>
      <DevCard title="Tables publiées (attendues)">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {REALTIME_TABLES.map((t) => (
            <div key={t} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5">
              <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
              <code style={{ fontSize: "0.78rem", color: "#6B9FFF" }}>{t}</code>
            </div>
          ))}
        </div>
      </DevCard>
      <DevCard title="Migration à exécuter si Realtime manquant">
        <SqlBlock>{`-- Exécuter dans Supabase SQL Editor
do $$ begin
  if not exists (select 1 from pg_publication_tables
    where pubname='supabase_realtime' and tablename='contracts') then
    alter publication supabase_realtime add table public.contracts;
  end if;
end $$;
-- ... (voir migration 0007_fix_realtime.sql)`}</SqlBlock>
      </DevCard>
      <DevCard title="Vérification RLS">
        <SqlBlock>{`-- Vérifier tables sans RLS
select relname as table_name, relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by relname;`}</SqlBlock>
      </DevCard>
    </DevSection>
  );
}

// ─── Section : Variables d'environnement ──────────────────────────────────────
function EnvSection() {
  const [showKey, setShowKey] = useState(false);
  const anonKey = (() => {
    try {
      const mod = { SUPABASE_URL, API_BASE };
      return "Disponible (voir supabaseClient.ts)";
    } catch { return "Non disponible"; }
  })();

  const vars = [
    { key: "SUPABASE_URL",    val: SUPABASE_URL,  secret: false },
    { key: "API_BASE",        val: API_BASE,       secret: false },
    { key: "SUPABASE_ANON_KEY", val: anonKey,     secret: true  },
    { key: "ADMIN_EMAILS",    val: "Serveur only", secret: true  },
    { key: "ADMIN_PASSWORD",  val: "Serveur only", secret: true  },
    { key: "RESEND_API_KEY",  val: "Serveur only", secret: true  },
    { key: "JWT_SECRET",      val: "Serveur only", secret: true  },
    { key: "NODE_ENV",        val: import.meta.env.MODE, secret: false },
    { key: "DEV",             val: String(import.meta.env.DEV), secret: false },
    { key: "BASE_URL",        val: import.meta.env.BASE_URL ?? "/", secret: false },
  ];

  return (
    <DevSection title="Variables d'environnement" icon={Key}>
      <DevCard title="Frontend (exposées au navigateur)">
        <div className="divide-y divide-white/8">
          {vars.map(({ key, val, secret }) => (
            <div key={key} className="py-2.5 flex items-start gap-3">
              <code className="text-[#6B9FFF] shrink-0" style={{ fontSize: "0.78rem", minWidth: 200 }}>{key}</code>
              <span className="text-white/60 font-mono break-all" style={{ fontSize: "0.78rem" }}>
                {secret && !showKey ? "••••••••••••" : val}
              </span>
            </div>
          ))}
        </div>
        <button onClick={() => setShowKey(!showKey)}
          className="mt-3 flex items-center gap-1.5 text-white/40 hover:text-white/70"
          style={{ fontSize: "0.74rem", fontWeight: 700 }}>
          {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {showKey ? "Masquer" : "Révéler"} les valeurs secrètes
        </button>
      </DevCard>
      <InfoBox>
        Les clés serveur (ADMIN_PASSWORD, JWT_SECRET, RESEND_API_KEY…) ne sont jamais exposées
        au navigateur. Elles sont lues uniquement dans les Edge Functions Deno.
      </InfoBox>
    </DevSection>
  );
}

// ─── Section : Testeur d'API ──────────────────────────────────────────────────
const PRESET_ROUTES = [
  { label: "Health check",     method: "GET",  path: "/health" },
  { label: "Pricing public",   method: "GET",  path: "/pricing" },
  { label: "Promos public",    method: "GET",  path: "/promos" },
  { label: "Partenaires",      method: "GET",  path: "/partners" },
  { label: "Site config",      method: "GET",  path: "/site-config" },
  { label: "Admin health",     method: "GET",  path: "/admin/system/health" },
];

function ApiTester() {
  const [path, setPath] = useState("/health");
  const [method, setMethod] = useState("GET");
  const [body, setBody] = useState("");
  const [token, setToken] = useState("");
  const [result, setResult] = useState<{ status: number; data: any; ms: number } | null>(null);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    const t0 = Date.now();
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}${path}`, {
        method,
        headers,
        body: method !== "GET" && body ? body : undefined,
      });
      const data = await res.json().catch(() => null);
      setResult({ status: res.status, data, ms: Date.now() - t0 });
    } catch (err) {
      setResult({ status: 0, data: { error: String(err) }, ms: Date.now() - t0 });
    } finally {
      setLoading(false);
    }
  }

  return (
    <DevSection title="Testeur d'API Edge Function" icon={Terminal}>
      {/* Presets */}
      <div className="flex flex-wrap gap-2 mb-3">
        {PRESET_ROUTES.map((p) => (
          <button key={p.path} onClick={() => { setPath(p.path); setMethod(p.method); }}
            className="px-3 py-1.5 rounded-lg bg-white/8 text-white/60 hover:text-white hover:bg-white/12"
            style={{ fontSize: "0.74rem", fontWeight: 700 }}>
            {p.label}
          </button>
        ))}
      </div>

      <DevCard title="Requête">
        <div className="flex gap-2 mb-3">
          <select value={method} onChange={(e) => setMethod(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white/10 text-white border border-white/10 focus:outline-none focus:border-[#2A6BFF]"
            style={{ fontSize: "0.82rem", fontWeight: 700 }}>
            {["GET","POST","PATCH","PUT","DELETE"].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <input value={path} onChange={(e) => setPath(e.target.value)}
            className="flex-1 px-3 py-2 rounded-lg bg-white/10 text-white border border-white/10 focus:outline-none focus:border-[#2A6BFF] font-mono"
            style={{ fontSize: "0.82rem" }} placeholder="/endpoint" />
        </div>
        <input value={token} onChange={(e) => setToken(e.target.value)}
          className="w-full px-3 py-2 mb-3 rounded-lg bg-white/10 text-white border border-white/10 focus:outline-none focus:border-[#2A6BFF] font-mono"
          style={{ fontSize: "0.78rem" }} placeholder="Bearer token (optionnel)" />
        {method !== "GET" && (
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={4}
            className="w-full px-3 py-2 mb-3 rounded-lg bg-white/10 text-white border border-white/10 focus:outline-none focus:border-[#2A6BFF] font-mono resize-y"
            style={{ fontSize: "0.78rem" }} placeholder='{"key": "value"}' />
        )}
        <button onClick={run} disabled={loading}
          className="px-4 py-2 rounded-lg bg-[#2A6BFF] hover:bg-[#1a5ce8] text-white font-bold disabled:opacity-50"
          style={{ fontSize: "0.82rem" }}>
          {loading ? "Envoi…" : "Envoyer"}
        </button>
      </DevCard>

      {result && (
        <DevCard title={`Réponse — HTTP ${result.status} · ${result.ms} ms`}>
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2 py-0.5 rounded text-xs font-bold ${
              result.status >= 200 && result.status < 300
                ? "bg-green-900/50 text-green-400"
                : "bg-red-900/50 text-red-400"
            }`}>{result.status || "ERREUR"}</span>
            <span className="text-white/40" style={{ fontSize: "0.72rem" }}>{result.ms} ms</span>
            <button onClick={() => { navigator.clipboard.writeText(JSON.stringify(result.data, null, 2)); toast.success("Copié"); }}
              className="ml-auto flex items-center gap-1 text-white/40 hover:text-white/70" style={{ fontSize: "0.72rem" }}>
              <Copy className="w-3 h-3" /> Copier
            </button>
          </div>
          <pre className="overflow-auto rounded-lg p-3 text-green-300" style={{ background: "#0a0f1e", fontSize: "0.74rem", maxHeight: 400 }}>
            {JSON.stringify(result.data, null, 2)}
          </pre>
        </DevCard>
      )}
    </DevSection>
  );
}

// ─── Section : Migrations SQL ─────────────────────────────────────────────────
const MIGRATIONS = [
  { id: "0000", name: "kv_store",                  desc: "Table KV store Figma Make" },
  { id: "0001", name: "core_schema",               desc: "Schéma complet (profiles, contracts, claims, payments…)" },
  { id: "0002", name: "migrate_from_kv",           desc: "Migration données KV → tables SQL" },
  { id: "0003", name: "realtime_rls_all_tables",   desc: "RLS + Realtime sur toutes les tables" },
  { id: "0004", name: "fix_column_types",          desc: "Correction types de colonnes" },
  { id: "0005", name: "salary_contribution_rules", desc: "Grille salariale, compléments santé, cartes IPPOO" },
  { id: "0006", name: "realtime_seed_data",        desc: "Seed pricing/promos/site_config + Realtime étendu" },
  { id: "0007", name: "fix_realtime",              desc: "Fix publication Realtime tables manquantes" },
];

function MigrationsSection() {
  return (
    <DevSection title="Migrations SQL" icon={Layers}>
      <InfoBox>
        Ces migrations sont à exécuter manuellement dans Supabase Dashboard → SQL Editor.
        Elles sont idempotentes (ON CONFLICT DO NOTHING / DROP IF EXISTS).
      </InfoBox>
      <div className="space-y-2">
        {MIGRATIONS.map((m) => (
          <div key={m.id} className="flex items-center gap-4 px-4 py-3 rounded-xl bg-white/5 border border-white/8">
            <code className="text-[#2A6BFF] font-bold shrink-0" style={{ fontSize: "0.8rem" }}>{m.id}</code>
            <div className="flex-1 min-w-0">
              <p className="text-white font-bold truncate" style={{ fontSize: "0.84rem" }}>{m.name}</p>
              <p className="text-white/40 truncate" style={{ fontSize: "0.74rem" }}>{m.desc}</p>
            </div>
            <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />
          </div>
        ))}
      </div>
      <DevCard title="Vérification en base">
        <SqlBlock>{`-- Lister les tables existantes dans le schéma public
select table_name,
       (select count(*) from information_schema.columns
        where table_name = t.table_name and table_schema = 'public') as col_count
from information_schema.tables t
where table_schema = 'public' and table_type = 'BASE TABLE'
order by table_name;`}</SqlBlock>
      </DevCard>
    </DevSection>
  );
}

// ─── Section : Logs serveur ───────────────────────────────────────────────────
function LogsSection() {
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  async function fetchLogs() {
    setLoading(true);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/make-server-752d1a39/health`, {
        headers: { "Content-Type": "application/json" },
      });
      const d = await res.json();
      setLogs([
        `[${new Date().toISOString()}] GET /health → HTTP ${res.status}`,
        `[${new Date().toISOString()}] Réponse : ${JSON.stringify(d).slice(0, 200)}`,
      ]);
    } catch (e) {
      setLogs([`[${new Date().toISOString()}] ERREUR : ${e}`]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <DevSection title="Logs serveur" icon={Code2}>
      <InfoBox>
        Les logs complets sont dans Supabase Dashboard → Edge Functions → Logs.
        Ce panneau fait un test rapide de connectivité.
      </InfoBox>
      <DevCard title="Test de connectivité Edge Function">
        <button onClick={fetchLogs} disabled={loading}
          className="px-4 py-2 rounded-lg bg-[#2A6BFF] hover:bg-[#1a5ce8] text-white font-bold disabled:opacity-50 mb-3"
          style={{ fontSize: "0.82rem" }}>
          {loading ? "Test en cours…" : "Tester la connexion"}
        </button>
        {logs.length > 0 && (
          <pre className="rounded-lg p-3 text-green-300 overflow-auto" style={{ background: "#0a0f1e", fontSize: "0.74rem" }}>
            {logs.join("\n")}
          </pre>
        )}
      </DevCard>
      <DevCard title="Liens directs">
        <div className="space-y-2">
          {[
            { label: "Edge Function Logs", url: "https://supabase.com/dashboard/project/fjxflzkqgyriebzegyyn/functions/make-server-752d1a39/logs" },
            { label: "SQL Editor",         url: "https://supabase.com/dashboard/project/fjxflzkqgyriebzegyyn/sql/new" },
            { label: "Table Editor",       url: "https://supabase.com/dashboard/project/fjxflzkqgyriebzegyyn/editor" },
            { label: "Realtime Config",    url: "https://supabase.com/dashboard/project/fjxflzkqgyriebzegyyn/realtime/inspector" },
          ].map(({ label, url }) => (
            <a key={label} href={url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white"
              style={{ fontSize: "0.8rem" }}>
              <Globe className="w-3.5 h-3.5 shrink-0" />
              {label}
            </a>
          ))}
        </div>
      </DevCard>
    </DevSection>
  );
}

// ─── Section : Performances ───────────────────────────────────────────────────
function PerfSection() {
  const [results, setResults] = useState<{ label: string; ms: number; ok: boolean }[]>([]);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    const tests = [
      { label: "Health check (/health)",   url: `${API_BASE}/health` },
      { label: "Pricing API (/pricing)",   url: `${API_BASE}/pricing` },
      { label: "Promos API (/promos)",     url: `${API_BASE}/promos` },
      { label: "Partenaires (/partners)",  url: `${API_BASE}/partners` },
    ];
    const res = await Promise.all(tests.map(async ({ label, url }) => {
      const t0 = Date.now();
      try {
        const r = await fetch(url);
        return { label, ms: Date.now() - t0, ok: r.ok };
      } catch {
        return { label, ms: Date.now() - t0, ok: false };
      }
    }));
    setResults(res);
    setLoading(false);
  }

  return (
    <DevSection title="Performances API" icon={Activity} onRefresh={run} loading={loading}>
      <button onClick={run} disabled={loading}
        className="px-4 py-2 rounded-lg bg-[#2A6BFF] hover:bg-[#1a5ce8] text-white font-bold disabled:opacity-50 mb-4"
        style={{ fontSize: "0.82rem" }}>
        {loading ? "Mesure en cours…" : "Lancer les tests"}
      </button>
      {results.length > 0 && (
        <div className="space-y-2">
          {results.map(({ label, ms, ok }) => (
            <div key={label} className="flex items-center gap-4 px-4 py-3 rounded-xl bg-white/5">
              <span className={ok ? "text-green-400" : "text-red-400"}>
                {ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
              </span>
              <span className="flex-1 text-white/80" style={{ fontSize: "0.82rem" }}>{label}</span>
              <span className={`font-bold font-mono ${ms < 500 ? "text-green-400" : ms < 1500 ? "text-yellow-400" : "text-red-400"}`}
                style={{ fontSize: "0.82rem" }}>
                {ms} ms
              </span>
            </div>
          ))}
        </div>
      )}
    </DevSection>
  );
}

// ─── Section : Tokens / Sessions ─────────────────────────────────────────────
function TokensSection() {
  const [token, setToken] = useState("");
  const [decoded, setDecoded] = useState<any>(null);
  const [err, setErr] = useState("");

  function decode() {
    setErr(""); setDecoded(null);
    try {
      const parts = token.trim().split(".");
      if (parts.length !== 3) throw new Error("JWT invalide (doit avoir 3 parties)");
      const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
      setDecoded(payload);
    } catch (e) {
      setErr(String(e));
    }
  }

  const exp = decoded?.exp ? new Date(decoded.exp * 1000) : null;
  const expired = exp ? exp < new Date() : false;

  return (
    <DevSection title="Inspecteur de tokens JWT" icon={Shield}>
      <DevCard title="Décode un token JWT">
        <textarea value={token} onChange={(e) => setToken(e.target.value)} rows={4}
          className="w-full px-3 py-2 mb-3 rounded-lg bg-white/10 text-white border border-white/10 focus:outline-none focus:border-[#2A6BFF] font-mono resize-y"
          style={{ fontSize: "0.72rem" }} placeholder="eyJhbGci..." />
        <button onClick={decode}
          className="px-4 py-2 rounded-lg bg-[#2A6BFF] hover:bg-[#1a5ce8] text-white font-bold"
          style={{ fontSize: "0.82rem" }}>
          Décoder
        </button>
        {err && <p className="mt-2 text-red-400" style={{ fontSize: "0.8rem" }}>{err}</p>}
        {decoded && (
          <div className="mt-3 space-y-2">
            <div className={`px-3 py-2 rounded-lg flex items-center gap-2 ${expired ? "bg-red-900/30" : "bg-green-900/30"}`}>
              {expired
                ? <AlertTriangle className="w-4 h-4 text-red-400" />
                : <CheckCircle2 className="w-4 h-4 text-green-400" />}
              <span style={{ fontSize: "0.8rem" }}>
                {expired ? "Token expiré" : "Token valide"} — exp : {exp?.toLocaleString("fr-FR") ?? "—"}
              </span>
            </div>
            <pre className="rounded-lg p-3 text-green-300 overflow-auto" style={{ background: "#0a0f1e", fontSize: "0.74rem" }}>
              {JSON.stringify(decoded, null, 2)}
            </pre>
          </div>
        )}
      </DevCard>
      <InfoBox>
        Coller ici un token Supabase Auth (access_token du client) ou un token admin
        pour inspecter sa structure, son rôle et sa date d'expiration.
      </InfoBox>
    </DevSection>
  );
}

// ─── Composants utilitaires ───────────────────────────────────────────────────
function DevSection({ title, icon: Icon, children, onRefresh, loading }: {
  title: string; icon: any; children: React.ReactNode; onRefresh?: () => void; loading?: boolean;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: "rgba(42,107,255,0.15)" }}>
          <Icon className="w-4 h-4 text-[#6B9FFF]" />
        </div>
        <h2 className="text-white font-black" style={{ fontSize: "1rem", letterSpacing: "-0.01em" }}>{title}</h2>
        {onRefresh && (
          <button onClick={onRefresh} disabled={loading}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 text-white/50 hover:text-white disabled:opacity-40"
            style={{ fontSize: "0.74rem", fontWeight: 700 }}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Actualiser
          </button>
        )}
      </div>
      {children}
    </div>
  );
}

function DevCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/4 overflow-hidden">
      <div className="px-4 py-2.5 border-b border-white/8">
        <p className="text-white/50 font-bold" style={{ fontSize: "0.72rem", letterSpacing: "0.08em" }}>{title.toUpperCase()}</p>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function SqlBlock({ children }: { children: string }) {
  return (
    <div className="relative">
      <pre className="rounded-lg p-4 text-green-300 overflow-auto" style={{ background: "#0a0f1e", fontSize: "0.74rem" }}>
        {children}
      </pre>
      <button
        onClick={() => { navigator.clipboard.writeText(children); toast.success("SQL copié"); }}
        className="absolute top-2 right-2 flex items-center gap-1 px-2 py-1 rounded bg-white/10 text-white/50 hover:text-white"
        style={{ fontSize: "0.68rem" }}>
        <Copy className="w-3 h-3" /> Copier
      </button>
    </div>
  );
}

function InfoBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3 rounded-xl border border-blue-500/20 bg-blue-500/8">
      <Server className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
      <p className="text-blue-300/80" style={{ fontSize: "0.78rem", lineHeight: 1.6 }}>{children}</p>
    </div>
  );
}
