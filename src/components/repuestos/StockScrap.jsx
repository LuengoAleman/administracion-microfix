import { useEffect, useState } from "react"
import { guardarPlaca, stockScrap } from "../../services/cajaService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { BotonCerrar } from "../common/BotonCerrar.jsx"
import { BuscadorModelo } from "../equipo/BuscadorModelo.jsx"

// Placas y equipos donantes: qué hay y qué piezas ya se les sacaron
export function StockScrap({ toast, search = "" }) {
  const [placas, setPlacas] = useState([])
  const [f, setF] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const cargar = async () => { const { data, error } = await stockScrap(); if (error) toast(textoError(error), "err"); else setPlacas(data || []) }
  useEffect(() => { cargar() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  async function guardar(p, aviso) {
    setOcupado(true)
    const { error } = await guardarPlaca(p)
    if (!error) await cargar()
    setOcupado(false)
    if (error) return toast(textoError(error), "err")
    toast(aviso); setF(null)
  }
  const q = search.trim().toLowerCase()
  const lista = placas.filter(p => !q || `${p.modelo} ${p.nota || ""}`.toLowerCase().includes(q))
  return <section aria-label="Stock de scrap" style={{ marginTop: 26 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12, flexWrap: "wrap" }}>
      <div style={{ flex: 1 }}><div style={{ fontSize: 18, fontWeight: 800 }}>♻️ Stock de scrap</div><div style={{ fontSize: 12, color: C.muted }}>{placas.filter(p => !p.agotada).length} disponibles · uso interno</div></div>
      <button style={ghostButtonStyle} onClick={() => setF({ marca: "", modelo: "", nota: "" })}>+ Agregar placa</button>
    </div>
    {f && <div style={{ ...cardStyle, marginBottom: 14, borderColor: C.accent }}>
      <BotonCerrar onClick={() => setF(null)} /><b>Placa o equipo donante</b><div style={{ clear: "both", marginBottom: 8 }} />
      <BuscadorModelo marca={f.marca} modelo={f.modelo} onElegir={m => setF({ ...f, marca: m.marca, modelo: m.modelo })} />
      <input aria-label="Nota de la placa" value={f.nota} maxLength={300} onChange={e => setF({ ...f, nota: e.target.value })} placeholder="Nota: en qué estado está, dónde se guarda" style={{ ...inputStyle, margin: "10px 0" }} />
      <button style={primaryButtonStyle} disabled={ocupado || !f.modelo} onClick={() => guardar({ modelo: `${f.marca} ${f.modelo}`.trim(), nota: f.nota }, "Placa guardada")}>Guardar placa</button>
    </div>}
    {!lista.length && <div style={{ fontSize: 13, color: C.muted }}>{q ? "Ninguna placa coincide." : "Todavía no hay placas. Se agregan solas al usar una pieza de scrap en una orden."}</div>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))", gap: 10 }}>{lista.map(p => <div key={p.id} style={{ ...cardStyle, opacity: p.agotada ? .6 : 1 }}>
      <div style={{ fontWeight: 700 }}>{p.modelo}{p.agotada && " · agotada"}</div>
      {p.nota && <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>{p.nota}</div>}
      <div style={{ fontSize: 13, margin: "8px 0" }}>{p.piezas.length ? <>Ya se le sacó:{p.piezas.map((x, i) => <div key={i}>• {x.pieza}{x.orden && ` (${x.orden})`}</div>)}</> : "Sin piezas sacadas"}</div>
      <button style={{ ...ghostButtonStyle, fontSize: 12, padding: "8px 12px" }} disabled={ocupado} onClick={() => guardar({ ...p, agotada: !p.agotada }, p.agotada ? "Vuelve a estar disponible" : "Marcada como agotada")}>{p.agotada ? "Volver a usar" : "Ya no sirve más"}</button>
    </div>)}</div>
  </section>
}
