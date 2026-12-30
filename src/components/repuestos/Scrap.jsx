import { BotonCerrar } from "../common/BotonCerrar.jsx"
import { useState } from "react"
import { stockScrap, usarScrap } from "../../services/cajaService.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { BuscadorModelo } from "../equipo/BuscadorModelo.jsx"
const PIEZAS = ["IC de carga", "Componente de placa", "Cámara", "Conector de carga", "Flex", "Pantalla", "Batería", "Parlante", "Tapa"]

// Pieza sacada de un equipo del depósito de scrap: se anota qué es y de qué modelo salió
export function Scrap({ r, usados, reload, toast }) {
  const [f, setF] = useState(null)
  const [placas, setPlacas] = useState([])
  const [ocupado, setOcupado] = useState(false)
  async function abrir() {
    setF({ pieza: "", marca: r.marca || "", modelo: r.modelo || "", placa: null })
    const { data } = await stockScrap()
    const mia = p => p.modelo.toLowerCase().includes((r.modelo || "-").toLowerCase())
    setPlacas((data || []).filter(p => !p.agotada).sort((a, b) => mia(b) - mia(a)))
  }
  async function guardar() {
    setOcupado(true)
    const { error } = await usarScrap(r.id, f.pieza, `${f.marca} ${f.modelo}`.trim(), f.placa)
    if (!error) await reload()
    setOcupado(false)
    if (error) return toast(textoError(error), "err")
    toast("Pieza anotada. La placa queda en el stock de scrap"); setF(null)
  }
  return <div style={{ margin: "0 0 14px" }}>
    {usados.map(e => <div key={e.id} style={{ fontSize: 13, marginBottom: 6 }}>♻️ <b>{e.repuesto}</b> · se obtuvo de scrap: {e.donante}</div>)}
    {!f ? <button type="button" style={{ ...ghostButtonStyle, color: C.text }} onClick={abrir}>♻️ El repuesto sale de scrap</button>
      : <div style={{ border: `1px solid ${C.accent}`, borderRadius: 10, padding: 12 }}>
        <BotonCerrar onClick={() => setF(null)} /><b>♻️ Repuesto de scrap</b><div style={{ clear: "both" }} />
        <input aria-label="Pieza de scrap" list="piezas-scrap" value={f.pieza} onChange={e => setF({ ...f, pieza: e.target.value })} placeholder="¿Qué pieza? Ej: IC de carga, cámara" style={{ ...inputStyle, margin: "8px 0", fontSize: 15 }} /><datalist id="piezas-scrap">{PIEZAS.map(p => <option key={p} value={p} />)}</datalist>
        <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginBottom: 6 }}>¿De qué modelo salió?</div>
        {placas.length > 0 && <select aria-label="Placa del stock de scrap" value={f.placa || ""} onChange={e => setF({ ...f, placa: e.target.value || null })} style={{ ...inputStyle, marginBottom: 8, fontSize: 15 }}><option value="">Otra placa: elijo el modelo</option>{placas.map(p => <option key={p.id} value={p.id}>{p.modelo}{p.piezas.length ? ` · ya sin: ${p.piezas.map(x => x.pieza).join(", ")}` : ""}</option>)}</select>}
        {!f.placa && <BuscadorModelo marca={f.marca} modelo={f.modelo} onElegir={m => setF({ ...f, marca: m.marca, modelo: m.modelo })} />}
        <div style={{ fontSize: 12, color: C.warn, margin: "10px 0" }}>De qué modelo salió queda interno. Con el presupuesto, el cliente ve: «La reparación incluye una pieza recuperada de una placa donante compatible».</div>
        <button type="button" style={primaryButtonStyle} disabled={ocupado || !f.pieza.trim() || (!f.placa && !f.modelo)} onClick={guardar}>Guardar scrap</button> <button type="button" style={ghostButtonStyle} onClick={() => setF(null)}>Cancelar</button>
      </div>}
  </div>
}
