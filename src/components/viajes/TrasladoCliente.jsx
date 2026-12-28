import { useEffect, useState } from "react"
import { CARAS_VIAJE } from "../../logic/viajes.js"
import { responderViaje, trasladosCliente } from "../../services/viajesService.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { fmtMoney, fmtTurno } from "../../utils/formatters.js"
// El cliente mira las fotos del mensajero y cierra el traslado
export function TrasladoCliente({ codigo, onCambio }) {
  const [l, setL] = useState([]), [mal, setMal] = useState(null), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false), [sin, setSin] = useState(false)
  const cargar = () => trasladosCliente(codigo).then(r => { setL(r.data); setSin(!!r.sinFotos) })
  useEffect(() => { cargar() }, [codigo])
  async function responder(v, ok) {
    if (!ok && (mal || "").trim().length < 5) return setError("Contanos qué no coincide.")
    setOcupado(true); setError(""); const { data, error: e } = await responderViaje(codigo, v.id, ok, ok ? null : mal); setOcupado(false)
    if (e || !data) return setError("No se pudo guardar. Probá de nuevo.")
    setMal(null); await cargar(); onCambio?.()
  }
  return l.map(v => { const pide = v.estado === "Por aceptar", entrega = v.tipo === "entrega"
    return <section key={v.id} aria-label={entrega ? "Entrega" : "Retiro"} style={{ background: C.surface2, border: `1px solid ${pide ? C.warn : C.border}`, borderRadius: 12, padding: 14, margin: "14px 0" }}>
      <b style={{ fontSize: 17 }}>{v.estado === "En camino" ? `🛵 ${v.mensajero || "El mensajero"} va en camino` : pide ? entrega ? "📥 ¿Recibiste bien tu teléfono?" : "📤 Mirá cómo retiramos tu teléfono" : v.estado === "Objetado" ? "⚠️ Avisaste que algo no coincide" : `✅ ${entrega ? "Entrega" : "Retiro"} cerrad${entrega ? "a" : "o"}`}</b>
      {v.cuando && <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{fmtTurno(v.cuando)}{v.mensajero && ` · fotos de ${v.mensajero}`}</div>}
      {v.estado === "En camino" && v.cobrar > 0 && <div style={{ marginTop: 6 }}>Tené a mano {fmtMoney(v.cobrar)}.</div>}
      {v.fotos.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 10 }}>{v.fotos.map(f => <a key={f.cara} href={f.url} target="_blank" rel="noreferrer" style={{ color: "var(--c-sub,#a3a9bf)", fontSize: 13, textAlign: "center" }}><img src={f.url} alt={CARAS_VIAJE[f.cara][1]} style={{ display: "block", width: "100%", height: f.cara === "fachada" ? 110 : 210, objectFit: "cover", borderRadius: 8 }} />{CARAS_VIAJE[f.cara][1]}</a>)}</div>}
      {pide && !v.fotos.length && <p role="alert" style={{ color: C.warn }}>{sin ? "No pudimos abrir las fotos." : "Todavía no se ven las fotos."} <button type="button" onClick={cargar} style={{ ...ghostButtonStyle, color: C.text }}>Probar de nuevo</button></p>}
      {pide && v.fotos.length > 0 && mal === null && <><p style={{ fontSize: 14, margin: "10px 0" }}>{entrega ? "Al aceptar confirmás que lo recibiste así." : "Al aceptar confirmás que tu teléfono salió así de tu casa."}</p>
        <button disabled={ocupado} style={{ ...primaryButtonStyle, width: "100%", padding: 14, fontSize: 16 }} onClick={() => responder(v, true)}>Sí, está bien: aceptar</button>
        <button style={{ ...ghostButtonStyle, width: "100%", color: C.text, padding: 12, marginTop: 8 }} onClick={() => setMal("")}>Algo no coincide</button></>}
      {pide && mal !== null && <div style={{ marginTop: 10 }}><textarea aria-label="Qué no coincide" autoFocus maxLength={300} value={mal} onChange={e => setMal(e.target.value)} placeholder="Ej: ese golpe de la esquina no estaba" style={{ ...inputStyle, minHeight: 80, fontSize: 16 }} /><div style={{ display: "flex", gap: 8, marginTop: 8 }}><button disabled={ocupado} style={primaryButtonStyle} onClick={() => responder(v, false)}>Avisar al taller</button><button style={ghostButtonStyle} onClick={() => { setMal(null); setError("") }}>Volver</button></div></div>}
      {v.estado === "Objetado" && <p style={{ fontSize: 14, margin: "8px 0 0" }}>El taller ya lo sabe y te va a escribir.</p>}{pide && error && <p role="alert" style={{ color: "#ff8fa3" }}>{error}</p>}
    </section> })
}
