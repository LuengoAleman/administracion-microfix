import { useEffect, useMemo, useState } from "react"
import { mapa } from "../../logic/envios.js"
import { CARAS_VIAJE, ESTADO_VIAJE, fotosQueLleva, porHacer, textoAceptar, TIPO_VIAJE, vieneAlLocal } from "../../logic/viajes.js"
import { enlace } from "../../config/taller.js"
import { asignarViaje, cerrarObjecion, confirmarViaje, fotosViaje, recibirViaje, salirViaje } from "../../services/viajesService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { textoError } from "../../utils/errores.js"
import { fmtFranja, fmtMoney, fmtTurno, primerNombre, waLink } from "../../utils/formatters.js"
import { SacarFoto } from "../equipo/SacarFoto.jsx"

function Miniatura({ blob, alt }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  return <img src={url} alt={alt} style={{ width: "100%", height: 150, objectFit: "cover", borderRadius: 8, marginBottom: 8, display: "block" }} />
}
const grande = { ...primaryButtonStyle, width: "100%", padding: 15, fontSize: 16 }

export function Viaje({ v, reps, recepcion, mensajeros, reload, toast }) {
  const [fotos, setFotos] = useState({}), [abierto, setAbierto] = useState(v.estado === "En camino"), [ocupado, setOcupado] = useState(false), [ver, setVer] = useState(null)
  const T = TIPO_VIAJE[v.tipo], [estado, color] = ESTADO_VIAJE[v.estado], lleva = fotosQueLleva(v), faltan = lleva.filter(k => !fotos[k]), hacer = porHacer(v)
  const codigo = recepcion && reps.find(r => r.id === v.reparacion_id)?.codigo
  async function con(fn, aviso) {
    setOcupado(true); const { data, error } = await fn(); setOcupado(false)
    if (error) { toast(textoError(error), "err"); return null }
    if (aviso) toast(aviso); return data || true
  }
  async function salir() { if (await con(() => salirViaje(v.id), "Buen viaje")) { setAbierto(true); reload() } }
  async function confirmar() { const d = await con(() => confirmarViaje(v.id, fotos), T.hecho); if (!d) return; setFotos({}); setAbierto(false); reload() }
  async function mirar() { setVer(ver ? null : await fotosViaje(v)) }
  async function resolver() { const n = prompt("¿Cómo se resolvió con el cliente? Queda anotado.")?.trim(); if (n && await con(() => cerrarObjecion(v.id, n), "Anotado")) reload() }
  return <article aria-label={`${T.texto} ${v.equipo}`} style={{ ...cardStyle, padding: 16, marginBottom: 10, borderColor: v.estado === "Objetado" ? C.danger : v.prioridad && hacer ? "var(--c-accent2,#ff6b35)" : C.border }}>
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}><b style={{ flex: 1, minWidth: 190, fontSize: 16 }}>{T.icono} {T.texto}: {v.equipo}{v.prioridad && hacer && " 🔥"}</b><b style={{ color, fontSize: 13 }}>{estado}</b></div>
    <div style={{ fontSize: 14, lineHeight: 1.7 }}>
      {v.direccion && <div>📍 {hacer ? <a href={mapa(v.direccion)} target="_blank" rel="noreferrer" style={{ color: C.accent, fontWeight: 700 }}>{v.direccion} · Ir con el mapa ↗</a> : v.direccion}</div>}
      <div style={{ color: "var(--c-sub,#a3a9bf)" }}>{[v.nro_orden, v.contacto, hacer ? v.hasta ? fmtFranja(v.desde, v.hasta) : v.desde && fmtTurno(v.desde) : v.confirmado_el && fmtTurno(v.confirmado_el), !recepcion && v.mensajero_nombre].filter(Boolean).join(" · ")}</div>
      {hacer && Number(v.cobrar) > 0 && <div style={{ color: C.warn, fontWeight: 800 }}>💵 Cobrá {fmtMoney(v.cobrar)} y entregalo en caja</div>}
      {v.respuesta_nota && <div style={{ color: "#ff8fa3" }}>El cliente dice: «{v.respuesta_nota}»</div>}{v.nota && <div style={{ color: "var(--c-sub,#a3a9bf)" }}>{v.nota}</div>}</div>
    {recepcion && hacer && <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 8, fontSize: 13, flexWrap: "wrap" }}>Lo hace <select aria-label={`Mensajero de ${v.equipo}`} value={v.mensajero || ""} disabled={ocupado} onChange={async e => { if (await con(() => asignarViaje(v.id, e.target.value), "Mensajero avisado")) reload() }} style={{ ...inputStyle, width: "auto", minWidth: 190 }}><option value="">Sin asignar</option>{v.mensajero && !mensajeros.some(m => m.id === v.mensajero) && <option value={v.mensajero}>{v.mensajero_nombre}</option>}{mensajeros.map(m => <option key={m.id} value={m.id}>{m.nombre}</option>)}</select></label>}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
      {v.estado === "Pendiente" && <button style={{ ...primaryButtonStyle, padding: "12px 18px" }} disabled={ocupado} onClick={salir}>🛵 Estoy saliendo</button>}
      {hacer && <button aria-expanded={abierto} style={{ ...ghostButtonStyle, color: C.text }} onClick={() => setAbierto(!abierto)}>📷 {v.estado === "Pendiente" ? "Ya estoy ahí" : abierto ? "Ocultar fotos" : "Sacar fotos"}</button>}
      {hacer && v.telefono && <a href={waLink(v.telefono, v.tipo === "compra" ? "Hola! Paso a buscar el repuesto." : `Hola${v.contacto ? ` ${primerNombre(v.contacto)}` : ""}! Soy el mensajero del taller. Voy en camino por tu ${v.equipo}.`)} target="_blank" rel="noreferrer" style={{ ...ghostButtonStyle, color: "#25d366", borderColor: "#25d366", textDecoration: "none" }}>📲 Avisar que voy</a>}
      {v.confirmado_el && <button aria-expanded={!!ver} style={{ ...ghostButtonStyle, color: C.text }} onClick={mirar}>📷 {ver ? "Ocultar fotos" : "Ver fotos"}</button>}
      {v.estado === "Por aceptar" && v.telefono && <a href={waLink(v.telefono, textoAceptar(v, codigo && enlace(`o=${codigo}`), primerNombre(v.contacto)))} target="_blank" rel="noreferrer" style={{ ...primaryButtonStyle, background: "#25d366", textDecoration: "none" }}>📲 {codigo ? "Mandarle las fotos para que acepte" : "Pedirle que acepte las fotos"}</a>}
      {recepcion && vieneAlLocal(v) && <button style={primaryButtonStyle} disabled={ocupado} onClick={async () => { if (await con(() => recibirViaje(v.id), "Recibido: el técnico ya lo ve")) reload() }}>🏪 Llegó al local</button>}
      {recepcion && v.estado === "Objetado" && <button style={ghostButtonStyle} disabled={ocupado} onClick={resolver}>Ya lo resolvimos</button>}
    </div>
    {hacer && abierto && <div style={{ marginTop: 14 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>{lleva.map((k, i) => { const [icono, titulo, ayuda] = CARAS_VIAJE[k]; return <section key={k} aria-label={titulo} style={{ border: `1px ${fotos[k] ? "solid" : "dashed"} ${fotos[k] ? C.accent : C.border}`, borderRadius: 12, padding: 12 }}>
        <b>{fotos[k] ? "✓" : `${i + 1}.`} {icono} {titulo}</b><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "2px 0 8px" }}>{ayuda}</div>{fotos[k] && <Miniatura blob={fotos[k]} alt={titulo} />}
        <SacarFoto texto={fotos[k] ? "Repetir" : "Sacar foto"} toast={toast} onFoto={b => setFotos(f => ({ ...f, [k]: b }))} /></section> })}</div>
      <button style={{ ...grande, marginTop: 12, opacity: faltan.length ? .5 : 1 }} disabled={ocupado || faltan.length > 0} onClick={confirmar}>{ocupado ? "Subiendo las fotos..." : faltan.length ? `Falta${faltan.length > 1 ? "n" : ""} ${faltan.length} foto${faltan.length > 1 ? "s" : ""}` : `✓ ${T.boton}`}</button>
    </div>}
    {ver && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 8, marginTop: 12 }}>{ver.length ? ver.map(f => <a key={f.cara} href={f.url} target="_blank" rel="noreferrer" style={{ color: "var(--c-sub,#a3a9bf)", fontSize: 12, textAlign: "center" }}><img src={f.url} alt={CARAS_VIAJE[f.cara][1]} style={{ width: "100%", height: 170, objectFit: "cover", borderRadius: 8, display: "block" }} />{CARAS_VIAJE[f.cara][1]}</a>) : "No hay fotos para mostrar."}</div>}
  </article>
}
