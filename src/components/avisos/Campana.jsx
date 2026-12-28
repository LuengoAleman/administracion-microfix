import { useEffect, useState } from "react"
import { NIVELES_AVISO, sonar } from "../../logic/sonidos.js"
import { activarPush, esIphone, instalada, puedePush } from "../../services/avisosService.js"
import { C, ghostButtonStyle, primaryButtonStyle } from "../../styles/theme.js"
const hace = f => { const m = Math.round((Date.now() - new Date(f)) / 60000); return m < 1 ? "recién" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.floor(m / 60)} h` : `hace ${Math.floor(m / 1440)} d` }
const MAL = { bloqueado: "El navegador tiene bloqueados los avisos de esta página. Tocá el candado al lado de la dirección, buscá Notificaciones y elegí Permitir.", servidor: "No pudimos anotar este dispositivo. Probá de nuevo en un rato." }

export function useActivar({ setPush, toast }) {
  const [estado, setEstado] = useState("")
  async function activar() {
    setEstado("Activando...")
    const { ok, error } = await activarPush().catch(() => ({ error: "servidor" }))
    setPush(!!ok); setEstado(ok ? "" : MAL[error]); if (ok) toast("Listo: este dispositivo te va a avisar")
  }
  return { estado, activar }
}
const paraIphone = () => esIphone() && !instalada()

// Invitación a activar los avisos. Se puede cerrar y no vuelve a aparecer en ese dispositivo
export function PedirPermiso({ a, toast }) {
  const [oculta, setOculta] = useState(() => { try { return localStorage.getItem("taller-avisos-no") === "si" } catch { return false } })
  const { estado, activar } = useActivar({ ...a, toast })
  if (a.push || oculta || !(puedePush() || paraIphone()) || (puedePush() && Notification.permission === "denied")) return null
  const cerrar = () => { setOculta(true); try { localStorage.setItem("taller-avisos-no", "si") } catch { /* vale hasta cerrar */ } }
  return <aside aria-label="Activar avisos" style={{ background: C.surface, border: `1px solid ${C.accent}`, borderRadius: 12, padding: 14, marginBottom: 16, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
    <div style={{ flex: 1, minWidth: 230 }}><b>🔔 ¿Te avisamos cuando te llega una tarea?</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{paraIphone() ? "En iPhone, primero agregá la app: tocá Compartir y después «Agregar a inicio». Abrila desde ese ícono y activá los avisos." : "Suena aunque tengas la app cerrada. El navegador te va a pedir permiso."}</div>{estado && <div role="status" style={{ fontSize: 13, color: C.warn, marginTop: 4 }}>{estado}</div>}</div>
    {!paraIphone() && <button style={primaryButtonStyle} onClick={activar}>Activar avisos</button>}<button aria-label="Cerrar invitación" style={{ ...ghostButtonStyle, color: C.text }} onClick={cerrar}>✕</button>
  </aside>
}

export function Campana({ a, ir, toast }) {
  const [abierta, setAbierta] = useState(false)
  const { estado, activar } = useActivar({ ...a, toast })
  const sin = a.avisos.filter(x => !x.leido), urgente = sin.some(x => x.nivel === "urgente")
  useEffect(() => { if (!abierta) return; const f = e => e.key === "Escape" && setAbierta(false); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f) }, [abierta])
  return <>
    <button aria-label={sin.length ? `Avisos: ${sin.length} sin leer` : "Avisos"} aria-expanded={abierta} onClick={() => setAbierta(!abierta)} style={{ ...ghostButtonStyle, position: "relative", padding: "5px 10px", fontSize: 17, borderColor: urgente ? NIVELES_AVISO.urgente.color : C.border }}>{a.silencio ? "🔕" : "🔔"}{sin.length > 0 && <b style={{ position: "absolute", top: -6, right: -6, background: urgente ? "var(--c-accent2,#ff6b35)" : C.danger, color: "#fff", borderRadius: 20, fontSize: 11, padding: "1px 6px" }}>{sin.length}</b>}</button>
    {abierta && <section role="dialog" aria-label="Avisos" style={{ position: "fixed", top: 58, right: 10, width: "min(390px, calc(100vw - 20px))", maxHeight: "calc(100vh - 75px)", overflowY: "auto", background: C.surface, border: `1px solid ${C.border}`, borderRadius: 14, padding: 14, zIndex: 200, boxShadow: "0 12px 40px rgba(0,0,0,.6)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}><b style={{ flex: 1, fontSize: 16 }}>Avisos</b>{sin.length > 0 && <button style={{ ...ghostButtonStyle, padding: "5px 10px", fontSize: 12 }} onClick={() => a.leidos(sin.map(x => x.id))}>Marcar leídos</button>}<button aria-label="Cerrar avisos" style={{ ...ghostButtonStyle, padding: "5px 11px", color: C.text }} onClick={() => setAbierta(false)}>✕</button></div>
      {!a.avisos.length && <p style={{ color: "var(--c-sub,#a3a9bf)" }}>Todavía no hay avisos.</p>}
      {a.avisos.map(x => { const n = NIVELES_AVISO[x.nivel] || NIVELES_AVISO.info; return <button key={x.id} onClick={() => { a.leidos([x.id]); setAbierta(false); if (x.tab) ir(x.tab) }} style={{ display: "block", width: "100%", textAlign: "left", background: x.leido ? "none" : C.surface2, border: "none", borderLeft: `4px solid ${x.leido ? C.border : n.color}`, borderRadius: 6, color: C.text, padding: "9px 11px", marginBottom: 6, cursor: "pointer", fontFamily: "inherit", opacity: x.leido ? .65 : 1 }}><b>{/^[🚨⚡]/u.test(x.titulo) ? "" : `${n.icono} `}{x.titulo}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{x.texto}</div><div style={{ fontSize: 11, color: "var(--c-sub,#a3a9bf)" }}>{hace(x.created_at)}</div></button> })}
      <div style={{ borderTop: `1px solid ${C.border}`, marginTop: 10, paddingTop: 12 }}>
        <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}><input type="checkbox" checked={!a.silencio} onChange={e => a.callarSiempre(!e.target.checked)} /> Que suene con la app abierta</label>
        <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "10px 0 6px" }}>Escuchá cómo suena cada uno:</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{Object.entries(NIVELES_AVISO).map(([k, n]) => <button key={k} style={{ ...ghostButtonStyle, padding: "6px 10px", fontSize: 12, color: n.color, borderColor: n.color }} onClick={() => sonar(k)}>▶ {n.nombre}</button>)}</div>
        {a.push ? <p style={{ fontSize: 13, color: C.accent, marginBottom: 0 }}>✓ Este dispositivo avisa con la app cerrada</p> : puedePush() && !paraIphone() ? <button style={{ ...primaryButtonStyle, marginTop: 12 }} onClick={activar}>Activar avisos en este dispositivo</button> : <p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginBottom: 0 }}>{paraIphone() ? "En iPhone: Compartir, «Agregar a inicio», y abrila desde ese ícono para activar los avisos." : "Este navegador no permite avisos con la app cerrada."}</p>}{estado && <p role="status" style={{ fontSize: 13, color: C.warn, marginBottom: 0 }}>{estado}</p>}
      </div>
    </section>}
  </>
}
