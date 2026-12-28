import { falta, nombreCon, paraFecha } from "../../logic/presencia.js"
import { useState } from "react"
import { compraDe, repuestoTurno, SIN_MODELO } from "../../logic/compras.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { distancia, leerEnvio, mapa } from "../../logic/envios.js"
import { cargaDe, textoCarga } from "../../logic/trabajo.js"
import { diaDe, fmtFranja, fmtMoney, fmtTurno, today } from "../../utils/formatters.js"
import { FotosTurno } from "./FotosTurno.jsx"

const STOCK = { hay: ["🟢 Hay repuesto", "#35d07f"], ultima: ["🟡 Última unidad", C.warn], comprar: ["🔴 Falta el repuesto", "#ff8fa3"], faltan_datos: ["❓ Confirmá el modelo con las fotos", C.warn] }
const COMPRA = { Pendiente: "en la lista de Compras", Pedido: "ya pedido, en camino", "No se consigue": "no se consigue por ahora", Cancelada: "compra cancelada: no se consigue" }

export function TarjetaTurno({ t, acciones: a, ops, reps, stock, compras, ingresarTurno, setTab, toast, breve, turnos = [], trabajos = [], tiempos = [] }) {
  const [fotos, setFotos] = useState(false)
  const rep = repuestoTurno(t, stock, reps), st = STOCK[rep.estado], compra = compraDe(t, compras)
  const revisar = t.estado === "A confirmar", hoy = today()
  return <div style={{ ...cardStyle, padding: 14, marginBottom: 8, borderColor: t.guardia ? "var(--c-accent2,#ff6b35)" : t.express ? "#ffb347" : revisar ? C.warn : C.border, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
    <div style={{ flex: 1, minWidth: 220 }}><div style={{ fontWeight: 800, color: t.guardia ? "#ff8a5c" : C.accent }}>{t.guardia && "🚨 GUARDIA · pedida el "}{fmtTurno(t.inicio)} {!t.guardia && <span style={{ color: C.muted, fontWeight: 500 }}>· {t.minutos} min</span>}</div>
      <div style={{ fontWeight: 700 }}>{t.cliente_nombre} · {t.marca} {t.modelo}</div><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{t.servicio}{t.detalle && ` · ${t.detalle}`}{t.sena > 0 && ` · ${t.guardia ? "pago" : "seña"} ${fmtMoney(t.sena)}`}{t.guardia && t.cliente_tel && ` · ${t.cliente_tel}`}</div>{t.guardia && t.viaje_desde && <div style={{ fontSize: 13 }}>⏱ Le dijimos que llegamos en {t.viaje_desde} a {t.viaje_hasta} min desde que se confirma el pago</div>}{t.mp_pagado && <div style={{ fontSize: 13, fontWeight: 700, color: "#35d07f" }}>✓ Pagado por Mercado Pago (tarjeta o cuenta)</div>}
      {t.express && <div style={{ fontSize: 13, fontWeight: 800, color: "#ffb347", marginTop: 3 }}>⚡ EXPRESS{Number(t.express_costo) > 0 && ` · recargo ${fmtMoney(t.express_costo)}`}: va primero y se compra ya</div>}
      {t.contacto && <div style={{ fontSize: 13, marginTop: 3 }}>👋 {leerEnvio(t.retiro)?.retiro ? "Lo entrega" : "Viene"} <b>{t.contacto}</b>{t.llegada && <b style={{ color: C.accent }}> · {t.llegada === "llegue" ? "YA LLEGÓ" : "está en camino"}</b>}</div>}
      {t.retiro && <div style={{ fontSize: 13, marginTop: 3 }}>🛵 <b>{leerEnvio(t.retiro).que}:</b> <a href={mapa(leerEnvio(t.retiro).direccion)} target="_blank" rel="noreferrer" style={{ color: C.accent }}>{leerEnvio(t.retiro).direccion} ↗</a>{!t.guardia && t.datos_completos && <> · <a href={distancia(leerEnvio(t.retiro).direccion)} target="_blank" rel="noreferrer" style={{ color: "var(--c-sub,#a3a9bf)" }}>ver distancia a la estación</a></>}{t.retira_desde && <div>📤 Retirar: <b>{fmtFranja(t.retira_desde, t.retira_hasta)}</b></div>}{t.entrega_desde ? <div>📥 Entregar: <b>{fmtFranja(t.entrega_desde, t.entrega_hasta)}</b></div> : leerEnvio(t.retiro).entrega && <div>📥 Entrega a coordinar</div>}</div>}
      {st && <div style={{ fontSize: 13, fontWeight: 700, color: st[1], marginTop: 3 }}>{st[0]} {rep.estado === "comprar" && (compra ? `· ${COMPRA[compra.estado] || ""}` : revisar ? "· se agrega a Compras al confirmar" : <button style={{ ...ghostButtonStyle, padding: "3px 10px", fontSize: 12 }} onClick={async () => { if (await a.pedir(t)) toast("Enviado a Compras") }}>Pedir a Compras</button>)}</div>}</div>
    {t.fotos?.length > 0 && <button aria-expanded={fotos} style={{ ...ghostButtonStyle, color: C.text }} onClick={() => setFotos(f => !f)}>📷 Fotos ({t.fotos.length})</button>}
    {t.comprobante && (revisar || !breve) && <button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => a.comprobante(t)}>🧾 Ver comprobante</button>}
    {t.estado !== "Reservado" && (revisar || !breve) && <select aria-label="Técnico del turno" value={a.operarioDe(t)} onChange={e => { const v = e.target.value; a.elegirTecnico(t, v); if (!revisar) a.cambiar(t, { operario_id: v || null }, "Técnico cambiado") }} style={{ ...inputStyle, width: 230 }}><option value="">Sin asignar</option>{paraFecha(ops, t.inicio).map(o => cargaDe(o, { reps, turnos, trabajos, tiempos })).map(c => <option key={c.op.id} value={c.op.id} disabled={falta(c.op)}>{nombreCon(c.op)}{!falta(c.op) && ` · ${textoCarga(c)}`}</option>)}</select>}
    {revisar && <><button style={primaryButtonStyle} disabled={a.ocupado === t.id} onClick={() => a.confirmar(t)}>{t.guardia ? "El pago está bien" : t.sena > 0 && !t.mp_pagado ? "Confirmar seña y turno" : "Confirmar turno"}</button><button style={dangerButtonStyle} disabled={a.ocupado === t.id} onClick={() => a.rechazar(t)}>Rechazar</button></>}
    {t.estado === "Confirmado" && <>{t.retira_desde || t.guardia ? <><button style={primaryButtonStyle} onClick={() => setTab("envios")}>📷 Retirar con fotos</button><button style={ghostButtonStyle} onClick={() => ingresarTurno(t)}>Cargar a mano</button></> : <button style={primaryButtonStyle} onClick={() => ingresarTurno(t)}>Llegó</button>}{!breve && !t.guardia && <button style={ghostButtonStyle} onClick={() => a.avisar(t, `Te recordamos tu turno: *${fmtTurno(t.inicio)}*`)}>📲 Recordar</button>}{!breve && diaDe(t.inicio) <= hoy && <button style={ghostButtonStyle} onClick={() => a.cambiar(t, { estado: "No vino" }, "Marcado como ausente")}>No vino</button>}</>}
    {(fotos || t.modelo === SIN_MODELO) && t.estado !== "Reservado" && <FotosTurno t={t} reps={reps} onModelo={m => a.ponerModelo(t, m)} toast={toast} />}
  </div>
}
