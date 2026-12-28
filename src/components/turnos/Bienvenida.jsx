import { useState } from "react"
import { leerEnvio, mapa } from "../../logic/envios.js"
import { AVISO_FOTOS } from "../../logic/viajes.js"
import { avisarLlegada, completarDatos } from "../../services/turnosService.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { diaDe, primerNombre, today, waLink } from "../../utils/formatters.js"
import { FieldGroup } from "../common/FieldGroup.jsx"
const grande = { ...inputStyle, fontSize: 16, padding: 13 }, boton = { ...primaryButtonStyle, width: "100%", padding: 15, fontSize: 16 }
// Último paso, con la seña ya registrada: quién viene o dónde se retira. Así, al llegar, ya se lo espera
export function Bienvenida({ codigo, t, telefono, onListo }) {
  const [f, setF] = useState({ contacto: "", direccion: "" }), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false)
  const envio = leerEnvio(t.retiro), buscamos = envio?.retiro, hoy = diaDe(t.inicio) === today()
  async function mandar(e) {
    e.preventDefault(); setOcupado(true); setError("")
    const { data, error } = await completarDatos({ codigo, ...f }); setOcupado(false)
    if (error || data?.error) return setError(data?.error || "No pudimos guardarlo. Probá de nuevo.")
    onListo()
  }
  async function llegada(que) { setOcupado(true); const { data } = await avisarLlegada(codigo, que); setOcupado(false); if (!data) return setError("No pudimos avisar. Escribinos por WhatsApp."); onListo() }
  if (!t.completo) return <form onSubmit={mandar} style={{ background: C.surface2, border: `1px solid ${C.accent}`, borderRadius: 12, padding: 16, marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
    <div><b style={{ fontSize: 18 }}>Último paso, {t.cliente || "y listo"}</b><div style={{ fontSize: 14, color: "var(--c-sub,#a3a9bf)", marginTop: 2 }}>{buscamos ? "Decinos dónde y a quién le tocamos el timbre." : "Decinos quién viene, así lo recibimos por su nombre."}</div></div>
    <FieldGroup label={buscamos ? "¿Quién nos lo entrega?" : "¿Quién viene al local?"}><input aria-label="Quién viene" value={f.contacto} required minLength={3} maxLength={120} onChange={e => setF({ ...f, contacto: e.target.value })} style={grande} placeholder={t.cliente ? `${t.cliente}, o quien venga por vos` : "Nombre"} autoComplete="name" /></FieldGroup>
    {envio && <FieldGroup label={buscamos ? "Dirección de retiro" : "¿A dónde te lo llevamos?"}><input aria-label="Dirección" value={f.direccion} required minLength={8} maxLength={200} onChange={e => setF({ ...f, direccion: e.target.value })} style={grande} placeholder="Calle, número, localidad y timbre" autoComplete="street-address" /></FieldGroup>}
    {envio && <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>Sin cargo hasta {Number(t.retiro_km)} km{t.envio_desde && ` de ${t.envio_desde}`}. Si estás más lejos te decimos el costo antes de ir, y si no te sirve podés traerlo con la misma seña.</div>}
    {envio && <div style={{ fontSize: 14 }}>📷 {AVISO_FOTOS}</div>}
    {error && <p role="alert" style={{ color: "#ff8fa3", margin: 0 }}>{error}</p>}<button style={boton} disabled={ocupado}>{ocupado ? "Guardando..." : "Listo, espérenme"}</button></form>
  return <section aria-label="Te esperamos" style={{ background: C.surface2, border: `1px solid ${C.accent}`, borderRadius: 12, padding: 16, marginTop: 16 }}>
    <b style={{ fontSize: 19 }}>{t.estado === "Confirmado" ? "Ya te estamos esperando" : "Listo, ya tenemos todo"}, {primerNombre(t.contacto || t.cliente)} 👋</b>
    <p style={{ margin: "6px 0 12px", lineHeight: 1.5 }}>{t.tecnico ? `${t.tecnico} se ocupa de tu equipo y ya sabe qué le pasa.` : "Apenas confirmemos la seña, un técnico queda a cargo de tu equipo."} {buscamos ? "Tenelo a mano y apagado. El mensajero le saca 2 fotos delante tuyo y después las aceptás desde acá." : "Decí tu nombre al llegar y te atendemos sin volver a explicar nada."}</p>
    {!buscamos && t.direccion && <a href={mapa(t.direccion)} target="_blank" rel="noreferrer" style={{ ...ghostButtonStyle, display: "block", textDecoration: "none", color: C.text, padding: 12, marginBottom: 8 }}>📍 {t.direccion} <span style={{ color: C.accent }}>Cómo llegar ↗</span>{t.horario && <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{t.horario}</div>}</a>}
    {!buscamos && t.estado === "Confirmado" && hoy && t.llegada !== "llegue" && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>{!t.llegada && <button type="button" style={{ ...ghostButtonStyle, flex: 1, color: C.text, padding: 12 }} disabled={ocupado} onClick={() => llegada("voy")}>🚶 Estoy yendo</button>}<button type="button" style={{ ...primaryButtonStyle, flex: 1, padding: 12 }} disabled={ocupado} onClick={() => llegada("llegue")}>👋 Ya llegué</button></div>}
    {t.llegada && <p role="status" style={{ color: C.accent, fontWeight: 700, margin: "0 0 8px" }}>{t.llegada === "llegue" ? "✓ Ya saben que llegaste" : "✓ Avisamos que estás en camino"}</p>}
    {error && <p role="alert" style={{ color: "#ff8fa3" }}>{error}</p>}
    {telefono && <a href={waLink(telefono, `Hola! Soy ${t.contacto || t.cliente}. Es por mi turno: ${window.location.href}`)} target="_blank" rel="noreferrer" style={{ ...ghostButtonStyle, display: "block", textAlign: "center", textDecoration: "none", color: "#25d366", borderColor: "#25d366", padding: 12 }}>📲 Hablar con el equipo de {t.nombre}</a>}
  </section>
}
