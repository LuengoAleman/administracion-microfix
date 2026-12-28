import { useEffect, useState } from "react"
import { WHATSAPP } from "../config/catalogs.js"
import { opcionesGuardia } from "../services/guardiaService.js"
import { TALLER } from "../config/taller.js"
import { tallerPublico } from "../services/versionesService.js"
import { opcionesTurno } from "../services/turnosService.js"
import { linkRed } from "../logic/empresa.js"
import { waLink } from "../utils/formatters.js"
import "@fontsource-variable/archivo/wdth.css"
import "../styles/inicio.css"

const FALLAS = [["Cámara", "camara", "Cámara con falla", "Borrosa o en negro"], ["Cambio de pantalla", "pantalla", "Pantalla rota", "Vidrio roto, manchas o sin imagen"], ["Placa / Componentes", "placa", "No enciende", "Lo revisamos y te decimos qué tiene"], ["Batería", "bateria", "Reemplazo de batería", "Dura poco o se apaga sola"], ["Limpieza química", "agua", "Equipo mojado", "No lo prendas ni lo cargues"], ["Conector de carga", "carga", "Carga deficiente", "No carga o hay que mover el cable"]]
const PASOS = [["Contanos qué le pasa", "Elegís la falla y el modelo, y ves el valor aproximado."], ["Reservá tu horario", "Abonás la seña y te confirmamos por WhatsApp."], ["Traelo o lo pasamos a buscar", "Vos elegís cómo viaja el teléfono, de ida y de vuelta."], ["Seguilo desde tu celular", "Ves cómo va, aceptás el presupuesto y te avisamos cuando está listo."]]

// Teléfono visto por dentro: cada pieza lleva a su reparación
function Telefono({ activa, setActiva, ir }) {
  const zona = (id, tipo, nombre, hijos) => <g className={`pieza ${activa === id ? "activa" : ""}`} role="link" tabIndex={-1} aria-label={nombre} onClick={() => ir(tipo)} onMouseEnter={() => setActiva(id)} onMouseLeave={() => setActiva("")}>{hijos}</g>
  return <svg viewBox="0 0 260 520" className="telefono" aria-hidden="true">
    <rect x="8" y="8" width="244" height="504" rx="42" className="cuerpo" /><rect x="20" y="20" width="220" height="480" rx="32" className="interior" />
    {zona("pantalla", "Cambio de pantalla", "Pantalla", <><path d="M130 24h78a28 28 0 0 1 28 28v150L176 178l-26-52z" className="relleno" /><path d="M236 116 180 122 150 126M180 122l16-98M180 122l-4 56M180 122l56 50M196 60l40-6M178 150l58 52" className="linea" /></>)}
    {zona("camara", "Cámara", "Cámara", <><rect x="34" y="36" width="82" height="86" rx="22" className="relleno" /><circle cx="60" cy="62" r="15" className="linea" /><circle cx="60" cy="98" r="15" className="linea" /><circle cx="93" cy="80" r="15" className="linea" /><circle cx="60" cy="62" r="5" className="punto" /><circle cx="60" cy="98" r="5" className="punto" /><circle cx="93" cy="80" r="5" className="punto" /></>)}
    {zona("placa", "Placa / Componentes", "No enciende", <><rect x="34" y="138" width="82" height="66" rx="8" className="relleno" /><rect x="46" y="150" width="26" height="22" rx="3" className="punto" /><path d="M82 152h22M82 162h22M46 182h26M46 192h14M84 176h18v16H84z" className="linea" /></>)}
    {zona("bateria", "Batería", "Batería", <><rect x="34" y="222" width="122" height="196" rx="12" className="relleno" /><rect x="76" y="212" width="38" height="12" rx="4" className="relleno" /><path d="M102 262 74 324h24l-10 52 34-66H98z" className="punto" /></>)}
    {zona("agua", "Limpieza química", "Equipo mojado", <><path d="M200 246c18 26 26 40 26 54a26 26 0 0 1-52 0c0-14 8-28 26-54z" className="relleno" /><path d="M190 304a12 12 0 0 0 12 12" className="linea" /><path d="M186 354c8 12 12 18 12 25a12 12 0 0 1-24 0c0-7 4-13 12-25zM218 370c7 10 10 16 10 22a10 10 0 0 1-20 0c0-6 3-12 10-22z" className="relleno" /></>)}
    {zona("carga", "Conector de carga", "Conector de carga", <><path d="M34 432h192v24a28 28 0 0 1-28 28H62a28 28 0 0 1-28-28z" className="relleno" /><rect x="98" y="458" width="64" height="18" rx="9" className="punto" /><path d="M52 448h34M174 448h34" className="linea" /></>)}
  </svg>
}

export function Inicio() {
  const [op, setOp] = useState(null)
  const [t, setT] = useState(null)
  const turnos = !t?.modulos || t.modulos.includes("turnos"), nombre = t?.nombre || (TALLER ? "" : "Microfix"), redes = ["instagram", "facebook", "tiktok"].map(k => [k, linkRed(k, t?.[k] || (k === "instagram" && !TALLER ? "microfix_ar" : ""))]).filter(([, l]) => l)
  const [guardia, setGuardia] = useState(null)
  const [activa, setActiva] = useState("")
  const [dato, setDato] = useState("")
  useEffect(() => { tallerPublico().then(({ data }) => setT(data)); opcionesTurno().then(({ data }) => setOp(data)); opcionesGuardia().then(({ data }) => setGuardia(data)) }, [])
  const ir = tipo => { window.location.href = `/?turno&s=${encodeURIComponent(tipo)}` }
  const tel = op?.telefono || t?.telefono || WHATSAPP, wa = waLink(tel, "Hola! Quiero hacer una consulta.")
  const fallas = op?.servicios?.length ? FALLAS.filter(([t]) => op.servicios.some(s => s.tipo === t)) : FALLAS
  function consultar(e) { e.preventDefault(); try { sessionStorage.setItem("microfix-consulta", dato.trim()) } catch { /* sin almacenamiento: lo escribe de nuevo */ } window.location.href = "/?estado" }
  return <div className="inicio">
    <header className="barra"><a href="/?inicio" className="marca">{t?.logo ? <img src={t.logo} alt={nombre} style={{ height: 42, maxWidth: 170, objectFit: "contain", background: "#fff", borderRadius: 8, padding: 4, boxSizing: "border-box", display: "block" }} /> : nombre}</a><nav aria-label="Principal"><a href="#estado">Estado de mi reparación</a>{turnos && <a href="/?turno" className="fuerte">Sacar turno</a>}</nav></header>
    <main>
      {guardia?.activa && <a href="/?guardia" className="guardia"><b>¿Se te mojó el teléfono?</b><span>Guardia 24 horas con retiro en zona sur y parte de CABA</span><strong>Pedir la guardia</strong></a>}
      {turnos && <section className="portada">
        <div className="texto"><h1>Tocá dónde falla tu teléfono</h1><p>Te mostramos el valor aproximado y elegís tu horario.</p></div>
        <Telefono {...{ activa, setActiva, ir }} />
        <ul className="fallas">{fallas.map(([tipo, id, nombre, detalle]) => <li key={id}><a href={`/?turno&s=${encodeURIComponent(tipo)}`} className={activa === id ? "activa" : ""} onMouseEnter={() => setActiva(id)} onMouseLeave={() => setActiva("")} onFocus={() => setActiva(id)} onBlur={() => setActiva("")}><b>{nombre}</b><span>{detalle}</span></a></li>)}</ul>
      </section>}
      <section className="estado" id="estado"><div><h2>¿Ya nos dejaste tu equipo?</h2><p>Mirá cómo va y cuánto sale.</p></div>
        <form onSubmit={consultar}><input aria-label="DNI o número de orden" value={dato} onChange={e => setDato(e.target.value)} required maxLength={20} placeholder="DNI o número de orden" /><button>Ver mi reparación</button></form></section>
      {turnos && <section className="pasos"><h2>Así de simple</h2><ol>{PASOS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol></section>}
      {turnos && (!op || op.retiro_km > 0) && <section className="envio"><div><h2>Lo pasamos a buscar y te lo llevamos arreglado</h2><p>{op ? `Sin costo hasta ${Number(op.retiro_km)} km del local. ` : ""}Si estás más lejos, te confirmamos el costo antes de ir.</p><a href="/?turno" className="boton">Pedir retiro a domicilio</a></div>
        <svg viewBox="0 0 420 150" aria-hidden="true"><path d="M58 112C120 20 180 140 232 70S330 30 362 74" className="ruta" /><path d="M20 132V92l38-30 38 30v40z" className="casa" /><path d="M50 132v-24h18v24" className="hueco" /><path d="M322 132V74h80v58z" className="casa" /><path d="M322 92h80M346 132v-24h32v24" className="hueco" /></svg></section>}
      {!TALLER && <section className="garantia"><h2>Con garantía por escrito</h2><p>Antes de empezar te decimos qué le vamos a cambiar, cuánto sale y qué cubre la garantía. Si aparece otra falla, te avisamos: no avanzamos sin tu OK.</p></section>}
    </main>
    <footer><div><b>{nombre}</b>{op?.direccion && <span>{op.direccion}</span>}{op?.horario && <span>{op.horario}</span>}{guardia?.cuit && <span>{[guardia.titular_legal, `CUIT ${guardia.cuit}`].filter(Boolean).join(", ")}</span>}</div>
      <div>{tel && <a href={wa} target="_blank" rel="noreferrer">WhatsApp</a>}{!TALLER && <a href="https://www.google.com/maps?cid=8560965956431165949" target="_blank" rel="noreferrer">Cómo llegar</a>}{redes.map(([k, l]) => <a key={k} href={l} target="_blank" rel="noreferrer">{{ instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" }[k]}</a>)}{!TALLER && <a href="/celular-mojado/">Celular mojado: qué hacer</a>}<a href="/?arrepentimiento">BOTÓN DE ARREPENTIMIENTO</a><a href="/?panel" className="equipo">Ingreso del equipo</a></div></footer>
    {tel && <a href={wa} target="_blank" rel="noreferrer" className="flotante" aria-label="Escribinos por WhatsApp">💬 WhatsApp</a>}
  </div>
}
