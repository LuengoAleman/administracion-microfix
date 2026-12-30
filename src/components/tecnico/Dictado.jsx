import { useRef, useState } from "react"
import { useDictado } from "../../hooks/useDictado.js"
import { puntuar } from "../../services/dictadoService.js"
import { enPartes } from "../../logic/dictado.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
const chico = { ...ghostButtonStyle, color: C.text, padding: "9px 13px" }
const Aviso = ({ children }) => children ? <div role="alert" style={{ color: C.warn, fontSize: 13 }}>{children}</div> : null
// Un toque para empezar a hablar y otro para guardar. El cronómetro sigue andando
export function DictarNovedad({ guardar, ocupado, style }) {
  const [texto, setTexto] = useState(null), [acomoda, setAcomoda] = useState(false), ultimo = useRef(""), d = useDictado(t => { ultimo.current = t; setTexto(t) })
  const poner = t => { ultimo.current = t; setTexto(t) }
  async function terminar() {
    setAcomoda(true); await d.parar(); if (ultimo.current.trim()) poner(await puntuar(ultimo.current)); setAcomoda(false)
    const partes = enPartes(ultimo.current); if (!partes.length) return
    for (let i = 0; i < partes.length; i++) if (!await guardar(partes[i], i === partes.length - 1 ? "Novedad anotada" : "")) return poner(partes.slice(i).join(" "))
    poner(null)
  }
  if (texto === null) return <button type="button" style={{ ...chico, ...style }} disabled={ocupado} onClick={() => { poner(""); d.empezar() }}>🎤 Dictar novedad</button>
  return <section aria-label="Dictar novedad" style={{ flexBasis: "100%", background: C.surface2, border: `1px solid ${d.escuchando ? C.danger : C.border}`, borderRadius: 10, padding: 12, display: "grid", gap: 8 }}>
    <b role="status">{d.escuchando ? "🔴 Te escucho: contá qué estás haciendo" : "Revisá y guardá"}</b>
    <textarea aria-label="Novedad dictada" value={texto} onChange={e => { const t = e.target.value; if (d.escuchando) d.parar().then(() => poner(t)); poner(t) }} placeholder="Se reemplazó el PMIC..." style={{ ...inputStyle, minHeight: 84, fontSize: 16 }} />
    <Aviso>{d.error}</Aviso>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button type="button" style={{ ...primaryButtonStyle, padding: "13px 20px", fontSize: 15, opacity: texto.trim() ? 1 : .5 }} disabled={ocupado || acomoda || !texto.trim()} onClick={terminar}>{acomoda ? "Acomodando las comas..." : "✓ Guardar novedad"}</button>
      <button type="button" style={chico} onClick={() => d.escuchando ? d.parar() : d.empezar(ultimo.current)}>{d.escuchando ? "⏸ Dejar de escuchar" : "🎤 Seguir dictando"}</button>
      <button type="button" style={ghostButtonStyle} onClick={async () => { await d.parar(); poner(null) }}>Descartar</button></div>
  </section>
}
// Micrófono para un casillero: agrega lo dictado a lo que ya estaba escrito
export function Microfono({ valor, onTexto, que }) {
  const ultimo = useRef(""), d = useDictado(t => { ultimo.current = t; onTexto(t) }), actual = useRef(valor); actual.current = valor
  // Al terminar acomoda las comas, salvo que la persona ya haya seguido escribiendo
  async function terminar() { await d.parar(); const t = ultimo.current; if (!t) return; const listo = await puntuar(t); if (actual.current === t) onTexto(listo); ultimo.current = "" }
  return <div style={{ marginTop: 6 }}><button type="button" aria-label={d.escuchando ? `Terminar de dictar ${que}` : `Dictar ${que}`} style={{ ...chico, borderColor: d.escuchando ? C.danger : C.border }} onClick={() => d.escuchando ? terminar() : d.empezar(valor || "")}>{d.escuchando ? "🔴 Escuchando. Tocá para terminar" : "🎤 Dictar"}</button><Aviso>{d.error}</Aviso></div>
}
