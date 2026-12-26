import { useEffect, useMemo, useState } from "react"
import { aplanar, buscarModelos, semejantes } from "../../logic/modelos.js"
import { C, ghostButtonStyle, inputStyle } from "../../styles/theme.js"

let guardada
export const cargarModelos = () => guardada ||= fetch("/modelos.json").then(r => { if (!r.ok) throw 0; return r.json() }).then(aplanar).catch(() => { guardada = null; return [] })

export function BuscadorModelo({ marca, modelo, onElegir }) {
  const [lista, setLista] = useState([])
  const [texto, setTexto] = useState("")
  const [activo, setActivo] = useState(0)
  useEffect(() => { cargarModelos().then(setLista) }, [])
  const res = useMemo(() => buscarModelos(lista, texto), [lista, texto])
  const parecidos = useMemo(() => semejantes(lista, marca, modelo), [lista, marca, modelo])
  const elegir = m => { onElegir(m); setTexto(""); setActivo(0) }
  const libre = () => { const [a, ...b] = texto.trim().split(/\s+/); elegir(b.length ? { marca: a, modelo: b.join(" ") } : { marca: marca || "", modelo: a }) }
  const tecla = e => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActivo(a => Math.min(a + 1, res.length - 1)) }
    if (e.key === "ArrowUp") { e.preventDefault(); setActivo(a => Math.max(a - 1, 0)) }
    if (e.key === "Enter" && texto.trim()) { e.preventDefault(); res[activo] ? elegir(res[activo]) : libre() }
  }
  return <div>
    {modelo && <div style={{ marginBottom: 8, padding: "10px 14px", border: `1px solid ${C.accent}`, borderRadius: 8, fontWeight: 800, fontSize: 16 }}>📱 {marca} {modelo}</div>}
    {parecidos.length > 0 && !texto && <div style={{ marginBottom: 10 }}><div style={{ fontSize: 12, color: "#a3a9bf", marginBottom: 6 }}>¿Seguro que es ese? Estos se parecen:</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{parecidos.map(m => <button key={m.modelo} type="button" onClick={() => elegir(m)} style={{ ...ghostButtonStyle, padding: "7px 11px", color: C.text }}>{m.modelo}</button>)}</div></div>}
    <input aria-label="Buscar modelo" value={texto} onChange={e => { setTexto(e.target.value); setActivo(0) }} onKeyDown={tecla} placeholder={modelo ? "Cambiar modelo..." : "Escribí el modelo o el código: a54, moto g32, SM-A546E"} style={{ ...inputStyle, fontSize: 16, padding: 12 }} autoComplete="off" />
    {texto.trim() && <div role="listbox" style={{ border: `1px solid ${C.border}`, borderRadius: 8, marginTop: 6, overflow: "hidden" }}>
      {res.map((m, i) => <div key={m.marca + m.modelo} role="option" aria-selected={i === activo} onClick={() => elegir(m)} onMouseEnter={() => setActivo(i)} style={{ padding: "9px 12px", cursor: "pointer", background: i === activo ? C.surface2 : C.bg, display: "flex", gap: 10, alignItems: "baseline" }}>
        <span style={{ fontWeight: 700 }}>{m.marca} {m.modelo}</span><span style={{ fontSize: 11, color: C.muted, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.codigos}</span>
      </div>)}
      <div role="option" aria-selected={false} onClick={libre} style={{ padding: "9px 12px", cursor: "pointer", fontSize: 12, color: C.accent }}>{res.length ? "No está en la lista:" : "No lo encontré."} usar «{texto.trim()}»</div>
    </div>}
  </div>
}
