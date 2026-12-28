import { useState } from "react"
import { PUESTOS } from "../../logic/situaciones.js"
import { borrarConsulta, meSirvio, responderConsulta } from "../../services/ayudaService.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
// Una situación: la de la base trae pasos; la del equipo, respuestas de los compañeros
export function Solucion({ s, perfil, ir, reload, toast, abierta: inicial, corta }) {
  const [abierta, setAbierta] = useState(!!inicial), [texto, setTexto] = useState(""), [ocupado, setOcupado] = useState(false)
  const propia = s.c && (s.c.autor === perfil.user_id || perfil.rol === "gerente")
  async function con(fn, aviso) { setOcupado(true); const { error } = await fn(); setOcupado(false); if (error) { toast(textoError(error), "err"); return false } if (aviso) toast(aviso); await reload(); return true }
  return <article style={{ border: `1px solid ${abierta ? C.accent : C.border}`, borderRadius: 11, marginBottom: 8, background: C.surface }}>
    <button aria-expanded={abierta} onClick={() => setAbierta(!abierta)} style={{ display: "flex", gap: 10, width: "100%", textAlign: "left", background: "none", border: "none", color: C.text, padding: corta ? "10px 12px" : 14, cursor: "pointer", fontFamily: "inherit", fontSize: 14 }}><b style={{ flex: 1 }}>{s.titulo}</b>{!corta && <span style={{ fontSize: 12, color: "#a3a9bf", flexShrink: 0 }}>{PUESTOS[s.puesto]}{s.c && (s.respuestas.length ? ` · ${s.c.autor_nombre}` : " · sin respuesta")}</span>}<span aria-hidden style={{ color: C.accent }}>{abierta ? "−" : "+"}</span></button>
    {abierta && <div style={{ padding: corta ? "0 12px 12px" : "0 14px 14px", lineHeight: 1.6, fontSize: 14 }}>
      {s.pasos && <ol style={{ margin: 0, paddingLeft: 20 }}>{s.pasos.map(p => <li key={p}>{p}</li>)}</ol>}
      {s.tab && ir && <button style={{ ...ghostButtonStyle, color: C.accent, marginTop: 8, padding: "7px 12px" }} onClick={() => ir(s.tab)}>Ir a esa pantalla</button>}
      {s.c && <>{s.c.detalle && <p style={{ margin: "0 0 10px", whiteSpace: "pre-wrap" }}>{s.c.detalle}</p>}
        {s.respuestas.map(r => <div key={r.id} style={{ borderLeft: `3px solid ${C.accent}`, paddingLeft: 10, marginBottom: 10 }}><div style={{ whiteSpace: "pre-wrap" }}>{r.texto}</div><div style={{ display: "flex", gap: 10, alignItems: "center", fontSize: 12, color: "#a3a9bf", marginTop: 4 }}>{r.autor_nombre}{r.autor !== perfil.user_id ? <button aria-pressed={r.sirvio.includes(perfil.user_id)} disabled={ocupado} onClick={() => con(() => meSirvio(r.id))} style={{ ...ghostButtonStyle, padding: "4px 10px", fontSize: 12, ...(r.sirvio.includes(perfil.user_id) ? { color: C.accent, borderColor: C.accent } : {}) }}>👍 Me sirvió{r.sirvio.length > 0 && ` (${r.sirvio.length})`}</button> : r.sirvio.length > 0 && <span>👍 {r.sirvio.length}</span>}</div></div>)}
        {!corta && <form onSubmit={async e => { e.preventDefault(); if (texto.trim().length >= 3 && await con(() => responderConsulta(s.c.id, texto), "Respuesta guardada")) setTexto("") }} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input aria-label={`Responder: ${s.titulo}`} value={texto} maxLength={2000} onChange={e => setTexto(e.target.value)} placeholder="¿Cómo lo resolviste vos?" style={{ ...inputStyle, flex: 1, minWidth: 180 }} /><button style={primaryButtonStyle} disabled={ocupado}>Responder</button>{propia && <button type="button" style={ghostButtonStyle} disabled={ocupado} onClick={() => confirm("¿Borrar esta consulta y sus respuestas?") && con(() => borrarConsulta(s.c.id), "Borrada")}>Borrar</button>}</form>}</>}
    </div>}
  </article>
}
