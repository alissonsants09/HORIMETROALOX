import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import {
  Gauge, LogIn, LogOut, Plus, Trash2, MapPin, User, Building2,
  Calendar, Wrench, ChevronDown, X, Save, AlertTriangle,
  ClipboardList, BarChart3, Settings, Truck, CheckCircle2,
} from "lucide-react";

/* =========================================================================
   PAINEL HORÍMETRO — controle de coleta de horímetro / km de máquinas
   pesadas, ocorrências de manutenção, e relatório de produção.
   ========================================================================= */

/* ---------- Helpers de storage (com fallback em memória) ---------- */
const memStore = {};
async function storeGet(key, shared = false) {
  try {
    if (window.storage && window.storage.get) {
      const r = await window.storage.get(key, shared);
      return r ? r.value : null;
    }
  } catch (e) { /* chave não existe */ }
  return memStore[key] ?? null;
}
async function storeSet(key, value, shared = false) {
  try {
    if (window.storage && window.storage.set) {
      await window.storage.set(key, value, shared);
      return;
    }
  } catch (e) { /* ignore */ }
  memStore[key] = value;
}

/* ---------- Dados padrão ---------- */
const DEFAULT_USERS = [
  { usuario: "admin", senha: "1234", nome: "Administrador" },
];

const DEFAULT_MACHINES = [
  { id: "m1", nome: "Trator MF 4275", tipo: "horas", apelido: "MF-01" },
  { id: "m2", nome: "Escavadeira CAT 320", tipo: "horas", apelido: "ESC-01" },
  { id: "m3", nome: "Caminhão Mercedes Atego", tipo: "km", apelido: "CAM-02" },
];

const DEFAULT_LOCAIS = ["Fazenda Santa Rita", "Sítio Bom Jesus", "Pátio Central", "Obra Km 12"];
const DEFAULT_CLIENTES = ["Cliente A", "Cliente B", "Cliente C"];
const DEFAULT_OPERADORES = ["João Silva", "Carlos Souza", "Marcos Lima"];

const MONTHS_PT = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

const PIE_COLORS = ["#EF6C2E", "#3D6B4F", "#D8B05A", "#7A8B73", "#C9602B", "#5A7A63", "#B0492C", "#8C9E84"];

function uid() { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
function todayISO() { const d = new Date(); return d.toISOString().slice(0, 10); }
function fmtNum(n) {
  if (n === null || n === undefined || n === "" || isNaN(n)) return "—";
  return Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
function dateLabel(iso) {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/* =========================================================================
   APP
   ========================================================================= */
export default function HorimetroApp() {
  const [booted, setBooted] = useState(false);
  const [session, setSession] = useState(null); // {usuario, nome}
  const [users, setUsers] = useState(DEFAULT_USERS);

  const [machines, setMachines] = useState(DEFAULT_MACHINES);
  const [locais, setLocais] = useState(DEFAULT_LOCAIS);
  const [clientes, setClientes] = useState(DEFAULT_CLIENTES);
  const [operadores, setOperadores] = useState(DEFAULT_OPERADORES);
  const [registros, setRegistros] = useState([]);

  const [tab, setTab] = useState("coleta"); // coleta | producao | cadastros
  const [toast, setToast] = useState(null);

  /* -------- carregar dados persistidos -------- */
  useEffect(() => {
    (async () => {
      const [u, m, l, c, o, r] = await Promise.all([
        storeGet("horimetro:users", true),
        storeGet("horimetro:machines", true),
        storeGet("horimetro:locais", true),
        storeGet("horimetro:clientes", true),
        storeGet("horimetro:operadores", true),
        storeGet("horimetro:registros", true),
      ]);
      if (u) try { setUsers(JSON.parse(u)); } catch {}
      if (m) try { setMachines(JSON.parse(m)); } catch {}
      if (l) try { setLocais(JSON.parse(l)); } catch {}
      if (c) try { setClientes(JSON.parse(c)); } catch {}
      if (o) try { setOperadores(JSON.parse(o)); } catch {}
      if (r) try { setRegistros(JSON.parse(r)); } catch {}
      setBooted(true);
    })();
  }, []);

  /* -------- persistir ao alterar (depois do boot) -------- */
  useEffect(() => { if (booted) storeSet("horimetro:users", JSON.stringify(users), true); }, [users, booted]);
  useEffect(() => { if (booted) storeSet("horimetro:machines", JSON.stringify(machines), true); }, [machines, booted]);
  useEffect(() => { if (booted) storeSet("horimetro:locais", JSON.stringify(locais), true); }, [locais, booted]);
  useEffect(() => { if (booted) storeSet("horimetro:clientes", JSON.stringify(clientes), true); }, [clientes, booted]);
  useEffect(() => { if (booted) storeSet("horimetro:operadores", JSON.stringify(operadores), true); }, [operadores, booted]);
  useEffect(() => { if (booted) storeSet("horimetro:registros", JSON.stringify(registros), true); }, [registros, booted]);

  function notify(msg, kind = "ok") {
    setToast({ msg, kind, id: uid() });
    window.clearTimeout(window.__toastT);
    window.__toastT = window.setTimeout(() => setToast(null), 3200);
  }

  if (!booted) {
    return (
      <div style={{ ...rootVars, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg)" }}>
        <div style={{ color: "var(--ink-soft)", fontFamily: "var(--font-body)", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <Gauge size={34} style={{ color: "var(--accent)" }} className="spin-slow" />
          <span style={{ fontFamily: "var(--font-display)", letterSpacing: "0.08em", textTransform: "uppercase", fontSize: 14 }}>Carregando painel…</span>
        </div>
        <GlobalStyle />
      </div>
    );
  }

  if (!session) {
    return (
      <LoginScreen
        users={users}
        onLogin={(s) => { setSession(s); notify(`Bem-vindo, ${s.nome.split(" ")[0]}.`); }}
      />
    );
  }

  return (
    <div style={{ ...rootVars, minHeight: "100vh", background: "var(--bg)", fontFamily: "var(--font-body)", color: "var(--ink)" }}>
      <GlobalStyle />
      <Shell
        session={session}
        tab={tab}
        setTab={setTab}
        onLogout={() => { setSession(null); notify("Sessão encerrada."); }}
      >
        {tab === "coleta" && (
          <ColetaTab
            machines={machines}
            locais={locais} setLocais={setLocais}
            clientes={clientes} setClientes={setClientes}
            operadores={operadores} setOperadores={setOperadores}
            registros={registros} setRegistros={setRegistros}
            session={session}
            notify={notify}
          />
        )}
        {tab === "producao" && (
          <ProducaoTab registros={registros} machines={machines} locais={locais} clientes={clientes} />
        )}
        {tab === "cadastros" && (
          <CadastrosTab
            machines={machines} setMachines={setMachines}
            locais={locais} setLocais={setLocais}
            clientes={clientes} setClientes={setClientes}
            operadores={operadores} setOperadores={setOperadores}
            users={users} setUsers={setUsers}
            notify={notify}
          />
        )}
      </Shell>
      {toast && <Toast toast={toast} />}
    </div>
  );
}

/* =========================================================================
   ESTILO GLOBAL / TOKENS
   ========================================================================= */
const rootVars = {
  "--bg": "#F4F0E6",
  "--bg-deep": "#ECE6D6",
  "--panel": "#FBF9F2",
  "--ink": "#1B1D19",
  "--ink-soft": "#5B5A4F",
  "--line": "#C9C0A8",
  "--line-strong": "#1B1D19",
  "--accent": "#E0631F",
  "--accent-ink": "#FBF9F2",
  "--accent-deep": "#B84E14",
  "--olive": "#3D5C42",
  "--olive-soft": "#E7EDE2",
  "--alert": "#B23A2E",
  "--alert-soft": "#F6E4DF",
  "--ok": "#3D5C42",
  "--font-display": "'Barlow Condensed', sans-serif",
  "--font-body": "'Inter', sans-serif",
  "--font-mono": "'JetBrains Mono', monospace",
};

function GlobalStyle() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&display=swap');
      * { box-sizing: border-box; }
      body { margin: 0; }
      ::selection { background: var(--accent); color: var(--accent-ink); }
      input, select, button, textarea { font-family: var(--font-body); }
      input:focus-visible, select:focus-visible, button:focus-visible, textarea:focus-visible, [tabindex]:focus-visible {
        outline: 2px solid var(--accent); outline-offset: 2px;
      }
      .scrollbar-thin::-webkit-scrollbar { height: 8px; width: 8px; }
      .scrollbar-thin::-webkit-scrollbar-thumb { background: var(--line); border-radius: 0; }
      .spin-slow { animation: spin 2.6s linear infinite; }
      @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { .spin-slow { animation: none; } }
      .hatch-accent {
        background-image: repeating-linear-gradient(135deg, var(--accent) 0 6px, var(--accent-deep) 6px 12px);
      }
      @keyframes toastIn { from { transform: translateY(12px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    `}</style>
  );
}

/* =========================================================================
   TELA DE LOGIN
   ========================================================================= */
function LoginScreen({ users, onLogin }) {
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    const found = users.find(
      (u) => u.usuario.toLowerCase() === usuario.trim().toLowerCase() && u.senha === senha
    );
    if (found) { setErro(""); onLogin(found); }
    else setErro("Usuário ou senha incorretos.");
  }

  return (
    <div style={{ ...rootVars, minHeight: "100vh", background: "var(--ink)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, position: "relative", overflow: "hidden" }}>
      <GlobalStyle />
      {/* faixa industrial decorativa */}
      <div className="hatch-accent" style={{ position: "absolute", top: 0, left: 0, right: 0, height: 10 }} />
      <div className="hatch-accent" style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 10 }} />

      <div style={{ width: "100%", maxWidth: 420, background: "var(--panel)", border: "3px solid var(--line-strong)", position: "relative" }}>
        <div style={{ padding: "30px 32px 24px", borderBottom: "3px solid var(--line-strong)", display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 50, height: 50, background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Gauge size={28} color="#fff" strokeWidth={2.4} />
          </div>
          <div>
            <div style={{ fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 800, letterSpacing: "0.01em", lineHeight: 1 }}>PAINEL HORÍMETRO</div>
            <div style={{ fontFamily: "var(--font-body)", fontSize: 12.5, color: "var(--ink-soft)", marginTop: 3, letterSpacing: "0.02em" }}>
              Controle de coleta · máquinas pesadas
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ padding: "28px 32px 32px", display: "flex", flexDirection: "column", gap: 16 }}>
          <Field label="Usuário">
            <input
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              placeholder="ex.: admin"
              autoFocus
              style={inputStyle}
            />
          </Field>
          <Field label="Senha">
            <input
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              placeholder="••••••"
              style={inputStyle}
            />
          </Field>

          {erro && (
            <div style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--alert)", fontSize: 13, fontWeight: 600, background: "var(--alert-soft)", border: "1.5px solid var(--alert)", padding: "9px 11px" }}>
              <AlertTriangle size={15} /> {erro}
            </div>
          )}

          <button type="submit" style={btnPrimary}>
            <LogIn size={17} /> ENTRAR
          </button>

          <div style={{ fontSize: 11.5, color: "var(--ink-soft)", textAlign: "center", marginTop: 4, lineHeight: 1.5 }}>
            Acesso de demonstração — usuário <strong style={{ color: "var(--ink)" }}>admin</strong> / senha <strong style={{ color: "var(--ink)" }}>1234</strong>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ink-soft)" }}>{label}</span>
      {children}
    </label>
  );
}

const inputStyle = {
  width: "100%",
  padding: "11px 12px",
  border: "2px solid var(--line)",
  background: "#fff",
  fontSize: 14.5,
  color: "var(--ink)",
  fontFamily: "var(--font-body)",
};

const btnPrimary = {
  display: "flex", alignItems: "center", justifyContent: "center", gap: 9,
  background: "var(--accent)", color: "#fff", border: "2px solid var(--line-strong)",
  padding: "12px 16px", fontFamily: "var(--font-display)", fontWeight: 700,
  fontSize: 15, letterSpacing: "0.04em", cursor: "pointer",
};

/* =========================================================================
   SHELL (layout com navegação)
   ========================================================================= */
function Shell({ session, tab, setTab, onLogout, children }) {
  const [mobileNav, setMobileNav] = useState(false);
  const NAV = [
    { id: "coleta", label: "Coleta de horímetro", icon: ClipboardList },
    { id: "producao", label: "Produção & relatórios", icon: BarChart3 },
    { id: "cadastros", label: "Cadastros", icon: Settings },
  ];

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      {/* SIDEBAR desktop */}
      <aside className="sidebar-desktop" style={{
        width: 232, flexShrink: 0, background: "var(--ink)", color: "#EFEAD9",
        display: "flex", flexDirection: "column", position: "sticky", top: 0, height: "100vh",
      }}>
        <div style={{ padding: "22px 20px", borderBottom: "1px solid #34362F", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 36, height: 36, background: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Gauge size={20} color="#fff" />
          </div>
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 17, lineHeight: 1.05 }}>PAINEL<br />HORÍMETRO</div>
        </div>

        <nav style={{ flex: 1, padding: "16px 12px", display: "flex", flexDirection: "column", gap: 4 }}>
          {NAV.map((n) => (
            <NavBtn key={n.id} active={tab === n.id} icon={n.icon} label={n.label} onClick={() => setTab(n.id)} />
          ))}
        </nav>

        <div style={{ padding: "14px 16px", borderTop: "1px solid #34362F", display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: "50%", background: "#34362F", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13 }}>
            {session.nome.slice(0, 1).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{session.nome}</div>
            <div style={{ fontSize: 10.5, color: "#9C9A8C" }}>@{session.usuario}</div>
          </div>
          <button onClick={onLogout} title="Sair" style={{ background: "transparent", border: "none", color: "#C9C0A8", cursor: "pointer", padding: 6 }}>
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      {/* TOPBAR mobile */}
      <div className="topbar-mobile" style={{
        display: "none", position: "fixed", top: 0, left: 0, right: 0, zIndex: 40,
        background: "var(--ink)", color: "#EFEAD9", padding: "12px 16px",
        alignItems: "center", justifyContent: "space-between", borderBottom: "3px solid var(--accent)",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <Gauge size={20} color="var(--accent)" />
          <span style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 16 }}>HORÍMETRO</span>
        </div>
        <button onClick={() => setMobileNav((v) => !v)} style={{ background: "transparent", border: "1px solid #56584C", color: "#EFEAD9", padding: "6px 10px" }}>
          <ChevronDown size={18} style={{ transform: mobileNav ? "rotate(180deg)" : "none" }} />
        </button>
      </div>
      {mobileNav && (
        <div className="topbar-mobile" style={{ display: "none", position: "fixed", top: 49, left: 0, right: 0, zIndex: 39, background: "var(--ink)", padding: "8px 12px 14px", flexDirection: "column", gap: 4 }}>
          {NAV.map((n) => (
            <NavBtn key={n.id} active={tab === n.id} icon={n.icon} label={n.label} onClick={() => { setTab(n.id); setMobileNav(false); }} />
          ))}
          <button onClick={onLogout} style={{ display: "flex", alignItems: "center", gap: 8, color: "#C9C0A8", background: "transparent", border: "none", padding: "10px 12px", fontSize: 13.5, cursor: "pointer" }}>
            <LogOut size={16} /> Sair ({session.nome})
          </button>
        </div>
      )}

      <main style={{ flex: 1, minWidth: 0 }}>
        <div className="main-pad" style={{ padding: "28px 32px 60px", maxWidth: 1180, margin: "0 auto" }}>
          {children}
        </div>
      </main>

      <style>{`
        @media (max-width: 880px) {
          .sidebar-desktop { display: none !important; }
          .topbar-mobile { display: flex !important; }
          .main-pad { padding: 78px 16px 50px !important; }
        }
      `}</style>
    </div>
  );
}

function NavBtn({ active, icon: Icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "left",
        padding: "10px 12px", background: active ? "var(--accent)" : "transparent",
        color: active ? "#fff" : "#D9D4C2", border: "none", cursor: "pointer",
        fontSize: 13.5, fontWeight: 600, fontFamily: "var(--font-body)",
        borderLeft: active ? "3px solid #fff" : "3px solid transparent",
      }}
    >
      <Icon size={17} strokeWidth={2.2} />
      {label}
    </button>
  );
}

/* =========================================================================
   COMPONENTES COMPARTILHADOS DE UI
   ========================================================================= */
function PageHeader({ eyebrow, title, children }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap", marginBottom: 22, borderBottom: "3px solid var(--line-strong)", paddingBottom: 14 }}>
      <div>
        <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--accent-deep)", marginBottom: 4 }}>{eyebrow}</div>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 30, fontWeight: 800, margin: 0, lineHeight: 1 }}>{title}</h1>
      </div>
      {children && <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>{children}</div>}
    </div>
  );
}

function Panel({ children, style, title, icon: Icon }) {
  return (
    <div style={{ background: "var(--panel)", border: "2px solid var(--line-strong)", ...style }}>
      {title && (
        <div style={{ padding: "12px 16px", borderBottom: "2px solid var(--line-strong)", display: "flex", alignItems: "center", gap: 8, background: "var(--bg-deep)" }}>
          {Icon && <Icon size={15} style={{ color: "var(--accent-deep)" }} />}
          <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13.5, letterSpacing: "0.03em", textTransform: "uppercase" }}>{title}</span>
        </div>
      )}
      <div style={{ padding: 16 }}>{children}</div>
    </div>
  );
}

function Toast({ toast }) {
  const isErr = toast.kind === "error";
  return (
    <div style={{
      position: "fixed", bottom: 22, right: 22, zIndex: 100, maxWidth: 320,
      background: isErr ? "var(--alert)" : "var(--ink)", color: "#fff",
      border: "2px solid var(--line-strong)", padding: "12px 16px",
      display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, fontWeight: 600,
      animation: "toastIn 0.25s ease-out",
    }}>
      {isErr ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} color="var(--accent)" />}
      {toast.msg}
    </div>
  );
}

/* combobox: digite OU selecione de uma lista salva */
function ComboField({ label, value, onChange, options, onAddOption, placeholder, icon: Icon }) {
  const [open, setOpen] = useState(false);
  const filtered = options.filter((o) => o.toLowerCase().includes((value || "").toLowerCase()));

  return (
    <div style={{ position: "relative" }}>
      <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ink-soft)" }}>{label}</span>
        <div style={{ position: "relative" }}>
          {Icon && <Icon size={15} style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: "var(--ink-soft)" }} />}
          <input
            value={value}
            placeholder={placeholder}
            onChange={(e) => { onChange(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 120)}
            style={{ ...inputStyle, paddingLeft: Icon ? 32 : 12 }}
          />
        </div>
      </label>
      {open && (
        <div className="scrollbar-thin" style={{
          position: "absolute", top: "100%", left: 0, right: 0, zIndex: 30, marginTop: 2,
          background: "#fff", border: "2px solid var(--line-strong)", maxHeight: 180, overflowY: "auto",
        }}>
          {filtered.length === 0 && (
            <div style={{ padding: "9px 12px", fontSize: 12.5, color: "var(--ink-soft)" }}>Nenhum local salvo com esse nome.</div>
          )}
          {filtered.map((opt) => (
            <div
              key={opt}
              onMouseDown={() => { onChange(opt); setOpen(false); }}
              style={{ padding: "9px 12px", fontSize: 13.5, cursor: "pointer", borderBottom: "1px solid var(--line)" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--olive-soft)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
            >
              {opt}
            </div>
          ))}
          {value && !options.includes(value) && (
            <div
              onMouseDown={() => { onAddOption(value); setOpen(false); }}
              style={{ padding: "9px 12px", fontSize: 13, cursor: "pointer", color: "var(--accent-deep)", fontWeight: 700, display: "flex", alignItems: "center", gap: 6 }}
            >
              <Plus size={14} /> Salvar "{value}" como novo
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* =========================================================================
   ABA: COLETA DE HORÍMETRO
   ========================================================================= */
function ColetaTab({ machines, locais, setLocais, clientes, setClientes, operadores, setOperadores, registros, setRegistros, session, notify }) {
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [filterMachine, setFilterMachine] = useState("todas");

  const visible = useMemo(() => {
    let list = [...registros].sort((a, b) => (b.data || "").localeCompare(a.data || ""));
    if (filterMachine !== "todas") list = list.filter((r) => r.maquinaId === filterMachine);
    return list;
  }, [registros, filterMachine]);

  function saveRegistro(data) {
    if (editId) {
      setRegistros((prev) => prev.map((r) => (r.id === editId ? { ...data, id: editId } : r)));
      notify("Registro atualizado.");
    } else {
      setRegistros((prev) => [...prev, { ...data, id: uid(), criadoPor: session.usuario }]);
      notify("Registro de horímetro salvo.");
    }
    setShowForm(false);
    setEditId(null);
  }

  function removeRegistro(id) {
    setRegistros((prev) => prev.filter((r) => r.id !== id));
    notify("Registro removido.", "error");
  }

  const editing = editId ? registros.find((r) => r.id === editId) : null;

  return (
    <div>
      <PageHeader eyebrow="Operação diária" title="Coleta de horímetro">
        <select value={filterMachine} onChange={(e) => setFilterMachine(e.target.value)} style={{ ...inputStyle, width: "auto", padding: "9px 10px" }}>
          <option value="todas">Todas as máquinas</option>
          {machines.map((m) => <option key={m.id} value={m.id}>{m.apelido} — {m.nome}</option>)}
        </select>
        <button onClick={() => { setEditId(null); setShowForm(true); }} style={btnPrimary}>
          <Plus size={16} /> NOVO REGISTRO
        </button>
      </PageHeader>

      {registros.length === 0 && !showForm && (
        <EmptyState
          title="Nenhum registro ainda"
          desc="Lance o primeiro apontamento de horímetro do dia para começar a acompanhar a produção das máquinas."
          actionLabel="Lançar primeiro registro"
          onAction={() => setShowForm(true)}
        />
      )}

      {visible.length > 0 && (
        <Panel title="Registros lançados" icon={ClipboardList} style={{ marginBottom: 22 }}>
          <div className="scrollbar-thin" style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "2px solid var(--line-strong)" }}>
                  {["DATA", "MÁQUINA", "OPERADOR", "LOCAL", "CLIENTE", "HORÍM. INICIAL", "HORÍM. FINAL", "TOTAL", ""].map((h) => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r, idx) => {
                  const m = machines.find((mm) => mm.id === r.maquinaId);
                  const total = (Number(r.horimetroFinal) || 0) - 0; // total acumulado mostrado é a soma pedida abaixo
                  const soma = (Number(r.horimetroInicial) || 0) + (Number(r.horimetroFinal) || 0);
                  const hasOcorrencia = r.ocorrencia && r.ocorrencia.trim().length > 0;
                  return (
                    <tr key={r.id} style={{ borderBottom: "1px solid var(--line)", background: idx % 2 ? "var(--bg)" : "transparent" }}>
                      <td style={td}>{dateLabel(r.data)}</td>
                      <td style={td}><strong>{m ? m.apelido : "—"}</strong><div style={{ fontSize: 11, color: "var(--ink-soft)" }}>{m ? m.nome : ""}</div></td>
                      <td style={td}>{r.operador || "—"}</td>
                      <td style={td}>{r.local || "—"}</td>
                      <td style={td}>{r.cliente || "—"}</td>
                      <td style={tdMono}>{fmtNum(r.horimetroInicial)} <UnitTag tipo={m?.tipo} /></td>
                      <td style={tdMono}>{fmtNum(r.horimetroFinal)} <UnitTag tipo={m?.tipo} /></td>
                      <td style={{ ...tdMono, color: "var(--accent-deep)", fontWeight: 700 }}>{fmtNum(soma)}</td>
                      <td style={{ ...td, whiteSpace: "nowrap" }}>
                        {hasOcorrencia && <Wrench size={14} style={{ color: "var(--alert)", marginRight: 8 }} title="Possui ocorrência" />}
                        <button onClick={() => { setEditId(r.id); setShowForm(true); }} style={iconBtn}>editar</button>
                        <button onClick={() => removeRegistro(r.id)} style={{ ...iconBtn, color: "var(--alert)" }}><Trash2 size={13} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {showForm && (
        <RegistroForm
          machines={machines}
          locais={locais} setLocais={setLocais}
          clientes={clientes} setClientes={setClientes}
          operadores={operadores} setOperadores={setOperadores}
          initial={editing}
          onCancel={() => { setShowForm(false); setEditId(null); }}
          onSave={saveRegistro}
        />
      )}
    </div>
  );
}

function UnitTag({ tipo }) {
  return <span style={{ fontSize: 10.5, color: "var(--ink-soft)", fontFamily: "var(--font-body)" }}>{tipo === "km" ? "km" : "h"}</span>;
}

const th = { textAlign: "left", padding: "9px 12px", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 11.5, letterSpacing: "0.05em", textTransform: "uppercase", whiteSpace: "nowrap" };
const td = { padding: "10px 12px", verticalAlign: "top" };
const tdMono = { ...td, fontFamily: "var(--font-mono)", fontWeight: 600, whiteSpace: "nowrap" };
const iconBtn = { background: "transparent", border: "1px solid var(--line)", padding: "4px 8px", fontSize: 11.5, marginRight: 6, cursor: "pointer", color: "var(--ink-soft)", fontWeight: 600 };

/* ---------- Formulário de registro (data, horímetro, operador, local, cliente, ocorrência) ---------- */
function RegistroForm({ machines, locais, setLocais, clientes, setClientes, operadores, setOperadores, initial, onCancel, onSave }) {
  const blank = {
    data: todayISO(),
    maquinaId: machines[0]?.id || "",
    operador: "",
    local: "",
    cliente: "",
    horimetroInicial: "",
    horimetroFinal: "",
    ocorrencia: "",
    tipoOcorrencia: "nenhuma",
  };
  const [form, setForm] = useState(initial || blank);
  const [errors, setErrors] = useState({});
  const machine = machines.find((m) => m.id === form.maquinaId);
  const soma = (Number(form.horimetroInicial) || 0) + (Number(form.horimetroFinal) || 0);
  const diferenca = (Number(form.horimetroFinal) || 0) - (Number(form.horimetroInicial) || 0);

  const [y, m, d] = (form.data || todayISO()).split("-");

  function setField(k, v) { setForm((f) => ({ ...f, [k]: v })); }
  function setDatePart(part, val) {
    let yy = y, mm = m, dd = d;
    if (part === "y") yy = val; if (part === "m") mm = val; if (part === "d") dd = val;
    setField("data", `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`);
  }

  function validate() {
    const e = {};
    if (!form.maquinaId) e.maquinaId = "Selecione a máquina.";
    if (form.horimetroInicial === "" || isNaN(form.horimetroInicial)) e.horimetroInicial = "Informe o horímetro inicial.";
    if (form.horimetroFinal === "" || isNaN(form.horimetroFinal)) e.horimetroFinal = "Informe o horímetro final.";
    if (Number(form.horimetroFinal) < Number(form.horimetroInicial)) e.horimetroFinal = "Final não pode ser menor que o inicial.";
    if (!form.operador.trim()) e.operador = "Informe o operador.";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    onSave(form);
  }

  return (
    <Panel title={initial ? "Editar registro" : "Novo registro de horímetro"} icon={Gauge} style={{ marginBottom: 24, borderColor: "var(--accent-deep)" }}>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 20 }}>

        {/* DATA */}
        <Section label="Data da coleta" icon={Calendar}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1.4fr 1fr", gap: 10, maxWidth: 420 }}>
            <select value={Number(d)} onChange={(e) => setDatePart("d", e.target.value)} style={inputStyle}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <select value={Number(m) - 1} onChange={(e) => setDatePart("m", Number(e.target.value) + 1)} style={inputStyle}>
              {MONTHS_PT.map((nm, i) => <option key={nm} value={i}>{nm}</option>)}
            </select>
            <select value={Number(y)} onChange={(e) => setDatePart("y", e.target.value)} style={inputStyle}>
              {Array.from({ length: 9 }, (_, i) => new Date().getFullYear() - 5 + i).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </Section>

        {/* MÁQUINA + OPERADOR */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <Field label="Máquina">
            <select value={form.maquinaId} onChange={(e) => setField("maquinaId", e.target.value)} style={inputStyle}>
              {machines.map((mac) => <option key={mac.id} value={mac.id}>{mac.apelido} — {mac.nome} ({mac.tipo === "km" ? "km" : "horas"})</option>)}
            </select>
            {errors.maquinaId && <ErrorMsg>{errors.maquinaId}</ErrorMsg>}
          </Field>
          <ComboField
            label="Operador no dia"
            icon={User}
            value={form.operador}
            onChange={(v) => setField("operador", v)}
            options={operadores}
            onAddOption={(v) => { setOperadores((p) => [...p, v]); setField("operador", v); }}
            placeholder="Nome do operador"
          />
          {errors.operador && <ErrorMsg>{errors.operador}</ErrorMsg>}
        </div>

        {/* LOCAL + CLIENTE */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <ComboField
            label="Local do serviço"
            icon={MapPin}
            value={form.local}
            onChange={(v) => setField("local", v)}
            options={locais}
            onAddOption={(v) => { setLocais((p) => [...p, v]); setField("local", v); }}
            placeholder="Digite ou selecione um local salvo"
          />
          <ComboField
            label="Cliente"
            icon={Building2}
            value={form.cliente}
            onChange={(v) => setField("cliente", v)}
            options={clientes}
            onAddOption={(v) => { setClientes((p) => [...p, v]); setField("cliente", v); }}
            placeholder="Digite ou selecione um cliente salvo"
          />
        </div>

        {/* HORÍMETRO — visual tipo odômetro */}
        <Section label={`Horímetro (${machine?.tipo === "km" ? "quilometragem" : "horas trabalhadas"})`} icon={Gauge}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <OdoInput
              label="Horímetro inicial"
              value={form.horimetroInicial}
              onChange={(v) => setField("horimetroInicial", v)}
              unit={machine?.tipo === "km" ? "km" : "h"}
              error={errors.horimetroInicial}
            />
            <OdoInput
              label="Horímetro final"
              value={form.horimetroFinal}
              onChange={(v) => setField("horimetroFinal", v)}
              unit={machine?.tipo === "km" ? "km" : "h"}
              error={errors.horimetroFinal}
            />
          </div>

          <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <SumTile label="Soma (inicial + final)" value={soma} unit={machine?.tipo === "km" ? "km" : "h"} />
            <SumTile label="Trabalhado no dia (final − inicial)" value={diferenca} unit={machine?.tipo === "km" ? "km" : "h"} highlight />
          </div>
        </Section>

        {/* OCORRÊNCIA / MANUTENÇÃO */}
        <Section label="Ocorrências e observações" icon={Wrench}>
          <div style={{ display: "flex", gap: 10, marginBottom: 10, flexWrap: "wrap" }}>
            {[
              { v: "nenhuma", l: "Sem ocorrência" },
              { v: "manutencao", l: "Manutenção" },
              { v: "quebra", l: "Quebra / parada" },
              { v: "observacao", l: "Observação geral" },
            ].map((opt) => (
              <button
                type="button"
                key={opt.v}
                onClick={() => setField("tipoOcorrencia", opt.v)}
                style={{
                  padding: "7px 12px", fontSize: 12.5, fontWeight: 700, cursor: "pointer",
                  border: "2px solid " + (form.tipoOcorrencia === opt.v ? "var(--alert)" : "var(--line)"),
                  background: form.tipoOcorrencia === opt.v ? "var(--alert-soft)" : "#fff",
                  color: form.tipoOcorrencia === opt.v ? "var(--alert)" : "var(--ink-soft)",
                }}
              >
                {opt.l}
              </button>
            ))}
          </div>
          <textarea
            value={form.ocorrencia}
            onChange={(e) => setField("ocorrencia", e.target.value)}
            placeholder="Descreva manutenções realizadas, problemas observados, peças trocadas, ou qualquer observação relevante sobre o dia de trabalho…"
            rows={4}
            style={{ ...inputStyle, resize: "vertical", fontFamily: "var(--font-body)" }}
          />
        </Section>

        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", borderTop: "2px solid var(--line)", paddingTop: 16 }}>
          <button type="button" onClick={onCancel} style={{ ...btnPrimary, background: "transparent", color: "var(--ink)", border: "2px solid var(--line-strong)" }}>
            <X size={16} /> CANCELAR
          </button>
          <button type="submit" style={btnPrimary}>
            <Save size={16} /> SALVAR REGISTRO
          </button>
        </div>
      </form>
    </Panel>
  );
}

function Section({ label, icon: Icon, children }) {
  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
        <Icon size={14} style={{ color: "var(--accent-deep)" }} />
        <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ink-soft)" }}>{label}</span>
      </div>
      {children}
    </div>
  );
}

function ErrorMsg({ children }) {
  return <div style={{ color: "var(--alert)", fontSize: 11.5, fontWeight: 600, marginTop: 4 }}>{children}</div>;
}

function OdoInput({ label, value, onChange, unit, error }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ink-soft)" }}>{label}</span>
      <div style={{ display: "flex", border: "2px solid " + (error ? "var(--alert)" : "var(--line-strong)"), background: "var(--ink)" }}>
        <input
          type="number" step="0.1" inputMode="decimal"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0000.0"
          style={{
            flex: 1, padding: "12px 12px", border: "none", background: "transparent",
            color: "#FFD9B8", fontFamily: "var(--font-mono)", fontSize: 22, fontWeight: 700,
            letterSpacing: "0.04em",
          }}
        />
        <div style={{ display: "flex", alignItems: "center", padding: "0 14px", color: "#9C9A8C", fontFamily: "var(--font-mono)", fontSize: 13, fontWeight: 700, borderLeft: "1px solid #3A3C33" }}>
          {unit}
        </div>
      </div>
      {error && <ErrorMsg>{error}</ErrorMsg>}
    </label>
  );
}

function SumTile({ label, value, unit, highlight }) {
  return (
    <div style={{ border: "2px solid var(--line-strong)", padding: "12px 14px", background: highlight ? "var(--olive-soft)" : "var(--bg)" }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", color: "var(--ink-soft)", marginBottom: 4 }}>{label}</div>
      <div style={{ fontFamily: "var(--font-mono)", fontSize: 24, fontWeight: 700, color: highlight ? "var(--olive)" : "var(--ink)" }}>
        {fmtNum(value)} <span style={{ fontSize: 13, color: "var(--ink-soft)" }}>{unit}</span>
      </div>
    </div>
  );
}

function EmptyState({ title, desc, actionLabel, onAction }) {
  return (
    <div style={{ border: "2px dashed var(--line)", padding: "46px 28px", textAlign: "center", background: "var(--panel)" }}>
      <Truck size={34} style={{ color: "var(--line)", marginBottom: 12 }} />
      <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 19, marginBottom: 6 }}>{title}</div>
      <div style={{ color: "var(--ink-soft)", fontSize: 13.5, maxWidth: 420, margin: "0 auto 18px" }}>{desc}</div>
      {onAction && <button onClick={onAction} style={{ ...btnPrimary, margin: "0 auto" }}><Plus size={16} /> {actionLabel}</button>}
    </div>
  );
}

/* =========================================================================
   ABA: PRODUÇÃO & RELATÓRIOS (com gráficos de pizza)
   ========================================================================= */
function ProducaoTab({ registros, machines, locais, clientes }) {
  const years = useMemo(() => {
    const set = new Set(registros.map((r) => (r.data || "").slice(0, 4)).filter(Boolean));
    set.add(String(new Date().getFullYear()));
    return Array.from(set).sort();
  }, [registros]);

  const [ano, setAno] = useState(String(new Date().getFullYear()));
  const [mes, setMes] = useState("todos");
  const [dia, setDia] = useState("todos");
  const [maquinaId, setMaquinaId] = useState("todas");

  const filtered = useMemo(() => {
    return registros.filter((r) => {
      if (!r.data) return false;
      const [y, m, d] = r.data.split("-");
      if (ano !== "todos" && y !== ano) return false;
      if (mes !== "todos" && Number(m) !== Number(mes)) return false;
      if (dia !== "todos" && Number(d) !== Number(dia)) return false;
      if (maquinaId !== "todas" && r.maquinaId !== maquinaId) return false;
      return true;
    });
  }, [registros, ano, mes, dia, maquinaId]);

  const totals = useMemo(() => {
    let inicial = 0, final = 0, soma = 0, trabalhado = 0;
    filtered.forEach((r) => {
      const hi = Number(r.horimetroInicial) || 0;
      const hf = Number(r.horimetroFinal) || 0;
      inicial += hi; final += hf; soma += hi + hf; trabalhado += (hf - hi);
    });
    return { inicial, final, soma, trabalhado, count: filtered.length };
  }, [filtered]);

  const byMachine = useMemo(() => {
    const map = {};
    filtered.forEach((r) => {
      const m = machines.find((mm) => mm.id === r.maquinaId);
      const key = m ? m.apelido : "Sem máquina";
      const hi = Number(r.horimetroInicial) || 0;
      const hf = Number(r.horimetroFinal) || 0;
      map[key] = (map[key] || 0) + (hi + hf);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 10) / 10 })).filter((d) => d.value > 0);
  }, [filtered, machines]);

  const byLocal = useMemo(() => {
    const map = {};
    filtered.forEach((r) => {
      const key = r.local || "Não informado";
      const hi = Number(r.horimetroInicial) || 0;
      const hf = Number(r.horimetroFinal) || 0;
      map[key] = (map[key] || 0) + (hi + hf);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 10) / 10 })).filter((d) => d.value > 0);
  }, [filtered]);

  const byCliente = useMemo(() => {
    const map = {};
    filtered.forEach((r) => {
      const key = r.cliente || "Não informado";
      const hi = Number(r.horimetroInicial) || 0;
      const hf = Number(r.horimetroFinal) || 0;
      map[key] = (map[key] || 0) + (hi + hf);
    });
    return Object.entries(map).map(([name, value]) => ({ name, value: Math.round(value * 10) / 10 })).filter((d) => d.value > 0);
  }, [filtered]);

  const ocorrencias = useMemo(() => filtered.filter((r) => r.ocorrencia && r.ocorrencia.trim()), [filtered]);

  return (
    <div>
      <PageHeader eyebrow="Resultados" title="Produção da coleta">
      </PageHeader>

      <Panel title="Filtrar período" icon={Calendar} style={{ marginBottom: 22 }}>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <FilterSelect label="Ano" value={ano} onChange={setAno} options={[{ v: "todos", l: "Todos" }, ...years.map((y) => ({ v: y, l: y }))]} />
          <FilterSelect label="Mês" value={mes} onChange={setMes} options={[{ v: "todos", l: "Todos" }, ...MONTHS_PT.map((m, i) => ({ v: String(i + 1), l: m }))]} />
          <FilterSelect label="Dia" value={dia} onChange={setDia} options={[{ v: "todos", l: "Todos" }, ...Array.from({ length: 31 }, (_, i) => ({ v: String(i + 1), l: String(i + 1) }))]} />
          <FilterSelect label="Máquina" value={maquinaId} onChange={setMaquinaId} options={[{ v: "todas", l: "Todas" }, ...machines.map((m) => ({ v: m.id, l: m.apelido }))]} />
        </div>
      </Panel>

      {filtered.length === 0 ? (
        <EmptyState title="Sem dados para esse período" desc="Ajuste os filtros acima ou lance novos registros na aba de coleta para ver os resultados de produção aqui." />
      ) : (
        <>
          {/* RESULTADOS NUMÉRICOS */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, marginBottom: 24 }}>
            <StatTile label="Registros no período" value={totals.count} mono={false} />
            <StatTile label="Soma horímetro inicial" value={fmtNum(totals.inicial)} />
            <StatTile label="Soma horímetro final" value={fmtNum(totals.final)} />
            <StatTile label="Inicial + final (total)" value={fmtNum(totals.soma)} highlight />
            <StatTile label="Total trabalhado (final − inicial)" value={fmtNum(totals.trabalhado)} olive />
          </div>

          {/* GRÁFICOS DE PIZZA */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 18, marginBottom: 24 }}>
            <PieCard title="Por máquina" data={byMachine} />
            <PieCard title="Por local de serviço" data={byLocal} />
            <PieCard title="Por cliente" data={byCliente} />
          </div>

          {/* OCORRÊNCIAS DO PERÍODO */}
          <Panel title={`Ocorrências e manutenções registradas (${ocorrencias.length})`} icon={Wrench}>
            {ocorrencias.length === 0 ? (
              <div style={{ color: "var(--ink-soft)", fontSize: 13.5 }}>Nenhuma ocorrência registrada nesse período.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {ocorrencias.map((r) => {
                  const m = machines.find((mm) => mm.id === r.maquinaId);
                  return (
                    <div key={r.id} style={{ border: "1.5px solid var(--line)", borderLeft: "4px solid var(--alert)", padding: "10px 14px", background: "var(--bg)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 4 }}>
                        <strong style={{ fontSize: 13.5 }}>{m ? m.apelido : "—"} · {dateLabel(r.data)}</strong>
                        <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.04em", color: "var(--alert)" }}>
                          {({ manutencao: "Manutenção", quebra: "Quebra / parada", observacao: "Observação geral" })[r.tipoOcorrencia] || "Observação"}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>{r.ocorrencia}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--ink-soft)" }}>{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} style={{ ...inputStyle, padding: "8px 10px", width: 140 }}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </label>
  );
}

function StatTile({ label, value, highlight, olive, mono = true }) {
  return (
    <div style={{ border: "2px solid var(--line-strong)", padding: "14px 16px", background: highlight ? "var(--accent)" : olive ? "var(--olive)" : "var(--panel)" }}>
      <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", color: highlight || olive ? "rgba(255,255,255,0.85)" : "var(--ink-soft)", marginBottom: 6 }}>{label}</div>
      <div style={{ fontFamily: mono ? "var(--font-mono)" : "var(--font-display)", fontSize: 24, fontWeight: 700, color: highlight || olive ? "#fff" : "var(--ink)" }}>{value}</div>
    </div>
  );
}

function PieCard({ title, data }) {
  return (
    <Panel title={title} icon={BarChart3}>
      {data.length === 0 ? (
        <div style={{ color: "var(--ink-soft)", fontSize: 13, padding: "20px 0", textAlign: "center" }}>Sem dados.</div>
      ) : (
        <div style={{ width: "100%", height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`} labelLine={false}>
                {data.map((entry, i) => <Cell key={entry.name} fill={PIE_COLORS[i % PIE_COLORS.length]} stroke="#fff" strokeWidth={1} />)}
              </Pie>
              <Tooltip formatter={(v) => fmtNum(v)} contentStyle={{ fontFamily: "Inter, sans-serif", fontSize: 12.5, border: "2px solid #1B1D19" }} />
              <Legend wrapperStyle={{ fontSize: 11.5, fontFamily: "Inter, sans-serif" }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

/* =========================================================================
   ABA: CADASTROS (máquinas, locais, clientes, operadores, usuários)
   ========================================================================= */
function CadastrosTab({ machines, setMachines, locais, setLocais, clientes, setClientes, operadores, setOperadores, users, setUsers, notify }) {
  return (
    <div>
      <PageHeader eyebrow="Configuração" title="Cadastros" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 18 }}>
        <MachineListEditor machines={machines} setMachines={setMachines} notify={notify} />
        <SimpleListEditor title="Locais de serviço" icon={MapPin} items={locais} setItems={setLocais} notify={notify} placeholder="ex.: Fazenda Boa Vista" />
        <SimpleListEditor title="Clientes" icon={Building2} items={clientes} setItems={setClientes} notify={notify} placeholder="ex.: Construtora Alfa" />
        <SimpleListEditor title="Operadores" icon={User} items={operadores} setItems={setOperadores} notify={notify} placeholder="ex.: José Pereira" />
        <UserListEditor users={users} setUsers={setUsers} notify={notify} />
      </div>
    </div>
  );
}

function SimpleListEditor({ title, icon, items, setItems, notify, placeholder }) {
  const [val, setVal] = useState("");
  function add() {
    const v = val.trim();
    if (!v) return;
    if (items.includes(v)) { notify("Esse item já existe.", "error"); return; }
    setItems((p) => [...p, v]);
    setVal("");
    notify(`"${v}" adicionado.`);
  }
  function remove(item) {
    setItems((p) => p.filter((i) => i !== item));
  }
  return (
    <Panel title={title} icon={icon}>
      <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
        <input value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder={placeholder} style={inputStyle} />
        <button onClick={add} style={{ ...btnPrimary, padding: "10px 14px" }}><Plus size={15} /></button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }} className="scrollbar-thin">
        {items.length === 0 && <div style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Nenhum item cadastrado.</div>}
        {items.map((item) => (
          <div key={item} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 10px", border: "1px solid var(--line)", fontSize: 13 }}>
            {item}
            <button onClick={() => remove(item)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--alert)" }}><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function MachineListEditor({ machines, setMachines, notify }) {
  const [nome, setNome] = useState("");
  const [apelido, setApelido] = useState("");
  const [tipo, setTipo] = useState("horas");

  function add() {
    if (!nome.trim() || !apelido.trim()) { notify("Informe nome e apelido da máquina.", "error"); return; }
    setMachines((p) => [...p, { id: uid(), nome: nome.trim(), apelido: apelido.trim(), tipo }]);
    setNome(""); setApelido(""); setTipo("horas");
    notify("Máquina cadastrada.");
  }
  function remove(id) { setMachines((p) => p.filter((m) => m.id !== id)); }

  return (
    <Panel title="Máquinas pesadas" icon={Truck}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
        <input value={apelido} onChange={(e) => setApelido(e.target.value)} placeholder="Apelido (ex.: TR-01)" style={inputStyle} />
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome / modelo (ex.: Trator MF 4275)" style={inputStyle} />
        <div style={{ display: "flex", gap: 8 }}>
          <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={{ ...inputStyle, flex: 1 }}>
            <option value="horas">Horas trabalhadas</option>
            <option value="km">Quilometragem</option>
          </select>
          <button onClick={add} style={{ ...btnPrimary, padding: "10px 14px" }}><Plus size={15} /></button>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }} className="scrollbar-thin">
        {machines.map((m) => (
          <div key={m.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 10px", border: "1px solid var(--line)", fontSize: 13 }}>
            <div><strong>{m.apelido}</strong> — {m.nome} <span style={{ color: "var(--ink-soft)", fontSize: 11 }}>({m.tipo === "km" ? "km" : "horas"})</span></div>
            <button onClick={() => remove(m.id)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--alert)" }}><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function UserListEditor({ users, setUsers, notify }) {
  const [nome, setNome] = useState("");
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");

  function add() {
    if (!nome.trim() || !usuario.trim() || !senha.trim()) { notify("Preencha todos os campos do usuário.", "error"); return; }
    if (users.some((u) => u.usuario.toLowerCase() === usuario.trim().toLowerCase())) { notify("Esse usuário já existe.", "error"); return; }
    setUsers((p) => [...p, { nome: nome.trim(), usuario: usuario.trim(), senha: senha.trim() }]);
    setNome(""); setUsuario(""); setSenha("");
    notify("Usuário criado.");
  }
  function remove(usr) {
    if (users.length <= 1) { notify("É preciso manter ao menos um usuário.", "error"); return; }
    setUsers((p) => p.filter((u) => u.usuario !== usr));
  }

  return (
    <Panel title="Usuários do sistema" icon={User}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
        <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome completo" style={inputStyle} />
        <div style={{ display: "flex", gap: 8 }}>
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} placeholder="Usuário" style={inputStyle} />
          <input value={senha} onChange={(e) => setSenha(e.target.value)} placeholder="Senha" style={inputStyle} />
        </div>
        <button onClick={add} style={btnPrimary}><Plus size={15} /> ADICIONAR USUÁRIO</button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 220, overflowY: "auto" }} className="scrollbar-thin">
        {users.map((u) => (
          <div key={u.usuario} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 10px", border: "1px solid var(--line)", fontSize: 13 }}>
            <div>{u.nome} <span style={{ color: "var(--ink-soft)", fontSize: 11 }}>@{u.usuario}</span></div>
            <button onClick={() => remove(u.usuario)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--alert)" }}><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
    </Panel>
  );
}
