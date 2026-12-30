import { compraAbierta } from "../logic/compras.js"
import { useEffect, useRef, useState } from "react"
import { usa } from "../logic/versiones.js"
import { Envios } from "./Envios.jsx"
import { Microfono } from "../components/tecnico/Dictado.jsx"
import { textoNovedades } from "../logic/dictado.js"
import { Avance } from "../components/tecnico/Avance.jsx"
import { DatoUrgente, ROJO, Urgente } from "../components/urgente/Urgente.jsx"
import { ordenUrgente } from "../logic/urgencia.js"
import { progreso, tipoGuia } from "../logic/guiaTecnica.js"
import { duracion, enCurso, estimadoDe, faltaInforme, miDia, minutosDe, trabajaEn } from "../logic/trabajo.js"
import { momentosDe } from "../services/fotosService.js"
import { pedirPrioridad } from "../services/trabajoService.js"
import { AccesoOrden } from "../components/equipo/Acceso.jsx"
import { SelectorTipo } from "../components/equipo/OtroTipo.jsx"
import { AvisoRepuesto } from "../components/common/AvisoRepuesto.jsx"
import { Empty } from "../components/common/Empty.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { MontoInput } from "../components/common/MontoInput.jsx"
import { CorregirModelo } from "../components/equipo/CorregirModelo.jsx"
import { YaNoEsta } from "../components/orden/YaNoEsta.jsx"
import { Fotos } from "../components/equipo/Fotos.jsx"
import { EnMiPoder } from "../components/repuestos/EnMiPoder.jsx"
import { Scrap } from "../components/repuestos/Scrap.jsx"
import { recalcular, sinCerrar } from "../logic/cierre.js"
import { versionesDe } from "../logic/proveedores.js"
import { CostoRepuesto } from "../components/orden/CostoRepuesto.jsx"
import { AREA } from "../config/areas.js"
import { ESTADO_COLOR, estadoTexto } from "../config/catalogs.js"
import { areaDe, areaPorTipo, diasEnArea, enTrabajo, estaDemorada, estadosPara } from "../logic/areas.js"
import { falta } from "../logic/presencia.js"
import { ponePrecios, puede } from "../logic/acceso.js"
import { sinReparar, textoPrueba } from "../logic/recepcion.js"
import { consultarRepuesto } from "../logic/repuestos.js"
import { buscarTareas, paso, tareasDe } from "../logic/taller.js"
import { badgeStyle, C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"
import { saveCompra } from "../services/comprasService.js"
import { fmtMoney, fmtTurno } from "../utils/formatters.js"

const area = { ...inputStyle, minHeight: 80, fontSize: 14 }

// La usa el técnico y también gerencia cuando interviene en la orden de otro
export function Ficha({ guia, perfil, r, compra, reps, stock, guardarOrden, guardarCambios, cambiarEstado, cancelarOrden, avisarCliente, toast, onCerrar, entregas, reload, trabajos, avances, tiempos, trabajo, ops }) {
  const [f, setF] = useState({ ...r })
  // Si cambió el repuesto por fuera del formulario (scrap, devolución), se actualiza acá
  useEffect(() => setF(x => ({ ...x, stock_id: r.stock_id, stock_descontado: r.stock_descontado, sin_repuesto: r.sin_repuesto, costo_pieza: r.costo_pieza, precio_mo: r.precio_mo, proveedor_pieza: r.proveedor_pieza, calidad_pieza: r.calidad_pieza })), [r.stock_id, r.stock_descontado, r.sin_repuesto])
  const [ocupado, setOcupado] = useState(false)
  // Al abrirla queda a la vista desde su título, debajo de la barra fija
  const caja = useRef(null)
  useEffect(() => { caja.current?.scrollIntoView({ block: "start" }) }, [])
  const poner = c => setF(x => recalcular(x, c))
  const repuesto = consultarRepuesto(f, stock, reps)
  const novedades = textoNovedades(avances, r.id), diag = r.estado === "Diagnosticando", rep = r.estado === "En reparación"
  const costoStock = repuesto.item?.costo_unitario
  const accion = fn => async () => { setOcupado(true); try { await fn() } finally { setOcupado(false) } }
  async function guardar(cambios, aviso) {
    const { data, error, errorCompra, comprar } = await guardarOrden({ ...f, ...cambios }, r.id)
    if (error) { toast(textoError(error), "err"); return null }
    toast(errorCompra ? `Guardado, pero la compra no. ${textoError(errorCompra)}` : comprar ? `${aviso}. Repuesto pedido a Compras` : aviso, errorCompra ? "err" : undefined)
    return data
  }
  const precia = ponePrecios(perfil)
  // El técnico entrega el diagnóstico; el precio lo pone y lo manda quien atiende
  const diagnosticado = accion(async () => {
    if ((f.diagnostico || "").trim().length < 10) return toast("Escribí el diagnóstico: qué tiene y qué hay que hacer", "err")
    const data = await guardar({}, "Diagnóstico guardado")
    if (data && await guardarCambios(data, { a_cotizar: true }, "Listo: ya avisamos para que le pongan precio")) onCerrar()
  })
  const enviar = accion(async () => {
    if (!f.info_cliente?.trim()) return toast("Escribí qué le informamos al cliente", "err")
    if (!Number(f.precio_total)) return toast("Falta el precio", "err")
    if (versionesDe(f.tipo) && !f.sin_repuesto && !f.calidad_pieza && !confirm("No marcaste la calidad del repuesto y el cliente no la va a ver.\n\n¿Enviar el presupuesto igual?")) return
    const data = await guardar({ estado: "Presupuestado", presupuesto_estado: "Enviado", presupuesto_fecha: new Date().toISOString() }, "Presupuesto listo")
    if (data) { if (data.cliente_tel) await avisarCliente(data); onCerrar() }
  })
  const aprobado = accion(async () => { if (await guardar({ estado: "En reparación", presupuesto_estado: "Aceptado" }, "En reparación")) onCerrar() })
  const respuesta = si => accion(async () => {
    if (await guardarCambios(r, si ? { presupuesto_estado: "Aceptado", estado: "En reparación" } : { presupuesto_estado: "Rechazado", area: "retiro", stock_id: r.stock_descontado ? r.stock_id : null }, si ? "Aceptado: a reparar" : "No aceptó: devolver")) onCerrar()
  })
  // Antes de cerrar la orden hay que aclarar qué pasó con cada repuesto
  const deEsta = entregas.filter(e => e.reparacion_id === r.id && e.estado === "Entregado")
  const faltaAclarar = () => deEsta.length > 0 && (toast("Primero marcá si usaste o devolvés el repuesto", "err"), true)
  // Sin diagnóstico y foto no se termina. La base pide lo mismo (novedades_al_trabajar.sql)
  async function informeIncompleto() {
    const { data, error } = await momentosDe(r.id), falta = error ? textoError(error) : faltaInforme(f.diagnostico, data)
    if (falta) toast(falta, "err")
    return !!falta
  }
  const terminar = accion(async () => {
    if (faltaAclarar() || await informeIncompleto()) return
    const reservado = r.stock_id && !r.stock_descontado && stock.find(s => s.id === r.stock_id)?.nombre
    const usado = !reservado || confirm(`¿Usaste «${reservado}»?\n\nAceptar: sí, se descuenta del stock.\nCancelar: no lo usé, queda libre.`)
    if (compra && !confirm("El repuesto de esta orden figura sin recibir. ¿La reparación está terminada igual?")) return
    const data = await guardar(usado ? {} : { sin_repuesto: true, stock_id: null, costo_pieza: 0 }, "Informe guardado")
    if (data && await cambiarEstado(data, "Listo")) onCerrar()
  })
  const sinSolucion = accion(async () => { if (faltaAclarar()) return; 
    if (!f.info_cliente?.trim()) return toast("Escribí en «Para el cliente» por qué no se pudo reparar", "err")
    if (await informeIncompleto()) return
    if (!precia) { if (await guardar({}, "Informe guardado") && await cambiarEstado(r, "Sin solución")) { toast("Si se cobra la revisión, lo define quien atiende"); onCerrar() } return }
    const cobro = prompt("El equipo queda como IRREPARABLE.\n¿Cuánto se cobra por la revisión? Poné 0 si no se cobra.", "0")
    if (cobro === null) return
    const n = Number(cobro.replace(/\./g, "").replace(",", ".")) || 0
    if (await guardar({ precio_mo: n, precio_total: n, costo_pieza: 0 }, "Informe guardado") && await cambiarEstado(r, "Sin solución")) onCerrar()
  })
  return <div ref={caja} data-ficha style={{ ...cardStyle, borderColor: AREA[areaDe(r)].color, marginBottom: 16, scrollMarginTop: 64 }}>
    <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
      <div style={{ flex: 1 }}><div style={{ fontSize: 20, fontWeight: 800 }}>{r.marca} {r.modelo}</div><div style={{ color: "var(--c-sub,#a3a9bf)", fontSize: 13 }}>{r.nro_orden} · {r.cliente_nombre} · {r.tipo}{r.accesorios && ` · queda acá: ${r.accesorios}`}</div>{r.estado_equipo && <div style={{ fontSize: 13, color: C.warn }}>Llegó: {r.estado_equipo}</div>}{puede(perfil, "recepcion") && <CorregirModelo r={r} guardarCambios={guardarCambios} />}</div>
      <button style={ghostButtonStyle} onClick={onCerrar}>Cerrar</button>
    </div>
    {perfil.operario_id !== r.operario_id && <p style={{ background: C.surface2, borderRadius: 8, padding: 10, fontSize: 14, margin: "12px 0 0" }}>🛠️ {r.operario_id ? <>Esta orden la tiene <b>{ops.find(o => o.id === r.operario_id)?.nombre || "otro técnico"}</b>. Podés resolverla vos: queda registrado quién la cerró.</> : "Esta orden todavía no tiene técnico."}</p>}
    {ordenUrgente(r) && <div style={{ marginTop: 10 }}><Urgente x={r} /><DatoUrgente x={r} /></div>}
    {r.descripcion && <p style={{ background: C.surface2, borderRadius: 8, padding: 10, fontSize: 14 }}>🗣️ {r.descripcion}</p>}
    <AccesoOrden key={`a${r.id}`} r={r} puedeVer={perfil.operario_id === r.operario_id || puede(perfil, "administrar")} toast={toast} />
    {(textoPrueba(r.recepcion) || r.recepcion?.nota) && <div style={{ background: C.surface2, borderRadius: 8, padding: 10, fontSize: 14, marginTop: 10, lineHeight: 1.5 }}>{textoPrueba(r.recepcion) && <div>🔌 <b>Recepción probó:</b> {textoPrueba(r.recepcion)}</div>}{r.recepcion?.nota && <div>👀 <b>Recepción vio:</b> {r.recepcion.nota}</div>}</div>}
    {sinReparar(r.estado_equipo, r.tipo).length > 0 && r.recepcion && <p style={{ fontSize: 14, color: C.warn }}>No pidió reparar: {sinReparar(r.estado_equipo, r.tipo).join(", ").toLowerCase()}.</p>}
    {(diag || rep) && <Avance {...{ r, trabajos, avances, tiempos, trabajo }} mio={trabajaEn(r, perfil)} yo={perfil.operario_id} cambiarTrabajo={(tipo, a) => { const c = { tipo, area: a || areaPorTipo(tipo) }; poner(c); return guardar(c, `Ahora es: ${tipo}`) }} />}
    <div style={{ margin: "14px 0" }}><Fotos rep={r} momento={diag ? "diagnostico" : rep ? "final" : null} toast={toast} /></div>

    {r.calidad_pieza && <p style={{ background: C.surface2, borderRadius: 8, padding: 10, fontSize: 14 }}>🧩 Repuesto que va: <b>{r.calidad_pieza}</b></p>}
    <EnMiPoder entregas={sinCerrar(entregas).filter(e => e.reparacion_id === r.id)} reps={reps} reload={reload} toast={toast} titulo="📦 Repuesto de esta orden: ¿lo usaste?" />
    {(diag || rep) && <Scrap r={r} usados={entregas.filter(e => e.reparacion_id === r.id && e.origen === "Scrap")} reload={reload} toast={toast} />}
    {(diag || rep) && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))", gap: 12, marginBottom: 12 }}>
      <FieldGroup label="🔒 Diagnóstico: qué tenía y qué hiciste (solo el equipo)"><textarea aria-label="Diagnóstico" value={f.diagnostico || ""} onChange={e => poner({ diagnostico: e.target.value })} style={area} placeholder="Corto en línea VBUS, se cambió..." /><div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}><Microfono que="el diagnóstico" valor={f.diagnostico} onTexto={t => poner({ diagnostico: t })} />{novedades && !(f.diagnostico || "").includes(novedades) && <button type="button" style={{ ...ghostButtonStyle, color: C.accent, padding: "9px 13px" }} onClick={() => poner({ diagnostico: [f.diagnostico?.trim(), novedades].filter(Boolean).join("\n") })}>📝 Usar mis novedades</button>}</div></FieldGroup>
      <FieldGroup label="👤 Para el cliente (lo ve en su link)"><textarea aria-label="Para el cliente" value={f.info_cliente || ""} onChange={e => poner({ info_cliente: e.target.value })} style={{ ...area, borderColor: C.accent }} placeholder="Hay que cambiar el conector de carga..." /><Microfono que="lo que ve el cliente" valor={f.info_cliente} onTexto={t => poner({ info_cliente: t })} /></FieldGroup>
    </div>}
    {diag && <>
      <FieldGroup label="Trabajo a realizar"><SelectorTipo aria-label="Trabajo a realizar" value={f.tipo} onChange={(tipo, area) => poner({ tipo, area: area || areaPorTipo(tipo) })} /></FieldGroup>
      <div style={{ marginTop: 12 }}><AvisoRepuesto oculto={!usa(perfil, "repuestos")} info={repuesto} form={f} onCambio={v => poner({ sin_repuesto: v })} /></div>
      {precia && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12, marginBottom: 14 }}>
        <FieldGroup label="Total al cliente ($)"><MontoInput aria-label="Total al cliente" value={f.precio_total} onChange={v => poner({ precio_total: v })} style={{ borderColor: C.accent, color: C.accent, fontWeight: 800 }} /></FieldGroup>
        <FieldGroup label="Mano de obra (automática)"><MontoInput aria-label="Mano de obra" value={f.precio_mo} onChange={v => poner({ precio_mo: v })} /></FieldGroup>
        <CostoRepuesto tipo={f.tipo} marca={f.marca} modelo={f.modelo} costo={f.costo_pieza} proveedor={f.proveedor_pieza} calidad={f.calidad_pieza} valor={f.precio_total} onCambio={poner} />
        {costoStock > 0 && !Number(f.costo_pieza) && <button type="button" onClick={() => poner({ costo_pieza: costoStock })} style={{ ...ghostButtonStyle, color: C.accent }}>Usar {fmtMoney(costoStock)} del stock</button>}
      </div>}
    </>}
    {diag && precia && r.gremio && Number(guia?.gremio_descuento) > 0 && <p style={{ color: C.warn, fontSize: 14 }}>Cliente del gremio: cargá el precio con {guia.gremio_descuento}% menos.{Number(f.precio_total) > 0 && ` Este total equivale a ${fmtMoney(Math.round(f.precio_total / (1 - guia.gremio_descuento / 100)))} de cliente final.`}</p>}
    {r.estado === "Presupuestado" && <p>{precia ? <>Presupuesto: <b>{fmtMoney(r.precio_total)}</b> · </> : ""}{paso(r, compra).nota}</p>}
    {rep && compra && <p style={{ color: C.warn, fontWeight: 700 }}>{paso(r, compra).nota}</p>}

    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {r.estado === "Ingresado" && <button style={{ ...primaryButtonStyle, padding: "12px 18px" }} disabled={ocupado} onClick={accion(async () => { if (await cambiarEstado(r, "Diagnosticando") && trabajaEn(r, perfil)) await trabajo.empezar(r, estimadoDe(r.tipo, tiempos)) })}>▶ Iniciar reparación</button>}
      {diag && <>{precia ? <button style={{ ...primaryButtonStyle, padding: "12px 18px" }} disabled={ocupado} onClick={enviar}>📲 Enviar presupuesto</button> : r.a_cotizar ? <b style={{ color: C.warn }}>⏳ Falta que le pongan precio</b> : <button style={{ ...primaryButtonStyle, padding: "12px 18px" }} disabled={ocupado} onClick={diagnosticado}>✅ Diagnóstico listo</button>}
        <button style={ghostButtonStyle} disabled={ocupado} onClick={aprobado}>Ya estaba aprobado</button></>}
      {precia && r.estado === "Presupuestado" && r.presupuesto_estado !== "Rechazado" && <><button style={primaryButtonStyle} disabled={ocupado} onClick={respuesta(true)}>El cliente aceptó</button><button style={dangerButtonStyle} disabled={ocupado} onClick={respuesta(false)}>No aceptó</button><button style={ghostButtonStyle} disabled={ocupado} onClick={() => avisarCliente(r)}>📲 Recordarle</button></>}
      {rep && <button style={{ ...primaryButtonStyle, padding: "12px 18px" }} disabled={ocupado} onClick={terminar}>✅ Reparado</button>}
      {(diag || rep) && <><button style={ghostButtonStyle} disabled={ocupado} onClick={accion(() => guardar({}, "Guardado"))}>Guardar</button><button style={{ ...dangerButtonStyle, marginLeft: "auto" }} disabled={ocupado} onClick={sinSolucion}>Irreparable</button></>}
      <YaNoEsta {...{ r, perfil, cambiarEstado, cancelarOrden }} onListo={onCerrar} />
    </div>
  </div>
}

export function MisTareas(props) {
  const { reps, ops, compras, setCompras, turnos, perfil, cambiarEstado, toast, uid, entregas, reload, trabajos, avances } = props
  // Gerencia arranca viendo el trabajo de todos
  const veTodo = puede(perfil, "administrar") || (puede(perfil, "general") && !perfil.operario_id)
  const [quien, setQuien] = useState(veTodo ? "todos" : perfil.operario_id || "")
  const todos = quien === "todos", nombreDe = id => ops.find(o => o.id === id)?.nombre || "Sin técnico"
  const [abierta, setAbierta] = useState(null)
  // Desde la barra del cronómetro se llega directo a la orden, aunque ya se esté en esta pantalla
  useEffect(() => {
    const r = props.foco && reps.find(x => x.id === props.foco.parte)
    if (!r || !enTrabajo(r)) return
    setBusca(""); setAbierta(r.id)
    const t = setTimeout(() => document.querySelector("[data-ficha]")?.scrollIntoView({ block: "start" }), 60)
    return () => clearTimeout(t)
  }, [props.foco?.n])
  const [busca, setBusca] = useState(""), buscando = !!busca.trim()
  const tareas = tareasDe(reps, quien, compras, ponePrecios(perfil))
  // Al buscar se mira en todo lo que la persona puede ver, sin importar de quién es
  const lista = buscando ? buscarTareas(tareasDe(reps, "todos", compras, ponePrecios(perfil)), busca) : tareas
  const misTurnos = turnos.filter(t => t.estado === "Confirmado" && (todos || t.operario_id === quien) && new Date(t.inicio) > Date.now() - 3600000)
  async function necesito() {
    const descripcion = prompt("¿Qué necesitás? Ej: flux, pantalla A32, estaño")?.trim()
    if (!descripcion) return
    const { data, error } = await saveCompra({ user_id: uid, descripcion: `${descripcion} (lo pide ${ops.find(o => o.id === (todos ? perfil.operario_id : quien))?.nombre || perfil.nombre || "el técnico"})`, categoria: "Insumos" })
    if (error) return toast(textoError(error), "err")
    setCompras(cs => [...cs, data]); toast("Pedido enviado a recepción")
  }
  const dia = miDia(trabajos, avances, reps, quien), curso = enCurso(trabajos, quien)
  async function prioridad(r) { const m = prompt("¿Por qué tendría que ser urgente? Lo decide recepción.")?.trim(); if (!m) return; const { error } = await pedirPrioridad(r.id, m); toast(error ? textoError(error) : "Pedido enviado a recepción", error ? "err" : undefined) }
  const actual = reps.find(r => r.id === abierta)
  async function abrir(t) {
    // Iniciar una orden propia arranca también el cronómetro
    if (t.r.estado === "Ingresado" && t.r.operario_id && t.r.operario_id === perfil.operario_id) {
      const otra = enCurso(trabajos, perfil.operario_id)
      if (otra && otra.reparacion_id !== t.r.id) return toast(`Primero pausá ${reps.find(r => r.id === otra.reparacion_id)?.nro_orden || "el otro equipo"} y contá cómo quedó`, "err")
      if (!await cambiarEstado(t.r, "Diagnosticando")) return
      await props.trabajo.empezar(t.r, estimadoDe(t.r.tipo, props.tiempos))
    }
    setBusca(""); setAbierta(t.r.id)
  }
  const grupos = [["hacer", "🔥 Para hacer ahora"], ["espera", "⏳ En espera"], ["listo", "✅ Terminadas, para entregar"]]
  return <div style={{ maxWidth: 900, margin: "0 auto" }}>
    <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16, flexWrap: "wrap" }}>
      <div style={{ flex: 1, fontSize: 20, fontWeight: 800 }}>🛠️ {todos ? "Tareas de todo el taller" : perfil.operario_id === quien ? "Mis tareas" : `Tareas de ${nombreDe(quien)}`} <span style={{ color: C.accent }}>{tareas.filter(t => t.grupo === "hacer").length}</span></div>
      {puede(perfil, "recepcion") && <button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => props.setTab("reps")}>Ver todas las reparaciones</button>}
      {usa(perfil, "repuestos") && <button style={{ ...ghostButtonStyle, color: C.text }} onClick={necesito}>🙋 Necesito un repuesto</button>}
      {puede(perfil, "general") && <select aria-label="Técnico" value={quien} onChange={e => { setQuien(e.target.value); setAbierta(null) }} style={{ ...inputStyle, width: 200 }}><option value="todos">Todo el taller</option>{ops.map(o => <option key={o.id} value={o.id}>{o.id === perfil.operario_id ? "Solo lo mío" : o.nombre}</option>)}</select>}
    </div>
    <div style={{ display: "flex", gap: 8, marginBottom: 14 }}><input type="search" aria-label="Buscar en las tareas" value={busca} onChange={e => setBusca(e.target.value)} placeholder="🔍 Buscar: S21, cliente, orden o falla" autoComplete="off" style={{ ...inputStyle, fontSize: 16, padding: 13 }} />{buscando && <button type="button" style={ghostButtonStyle} onClick={() => setBusca("")}>Borrar</button>}</div>
    {buscando && <p role="status" style={{ margin: "0 0 12px", color: C.sub }}>{lista.length ? `${lista.length} en el taller` : "No hay ningún equipo en el taller con eso."}{!lista.length && puede(perfil, "recepcion") && " Los entregados están en Reparaciones."}</p>}
    {!todos && !buscando && puede(perfil, "recepcion") && <p style={{ margin: "-8px 0 14px", color: C.sub }}>Acá están solo los equipos asignados a {perfil.operario_id === quien ? "vos" : ops.find(o => o.id === quien)?.nombre || "esa persona"}. Los de todo el taller están en Reparaciones.</p>}
    {quien && !todos && !buscando && <section aria-label="Mi día" style={{ ...cardStyle, padding: 14, marginBottom: 16, display: "flex", gap: 22, flexWrap: "wrap" }}>{[["Trabajado hoy", duracion(dia.minutos)], ["Equipos", dia.equipos], ["Terminados", dia.terminados], ["Pedidos de ayuda", dia.trabas]].map(([t, v]) => <div key={t}><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{t}</div><b style={{ fontSize: 19 }}>{v}</b></div>)}</section>}
    {!actual && !buscando && <Envios {...props} soloMios />}
    {!quien && <Empty icon="🔗" text="Tu usuario no está vinculado a un operario. Pedíselo al gerente." />}
    {actual && !buscando && <Ficha key={actual.id + actual.estado} {...props} r={actual} compra={compras.find(c => c.reparacion_id === actual.id && compraAbierta(c))} onCerrar={() => setAbierta(null)} />}
    {!actual && !buscando && quien && <EnMiPoder entregas={sinCerrar(entregas).filter(e => e.operario_id === quien)} reps={reps} reload={reload} toast={toast} />}
    {quien && !tareas.length && !buscando && <Empty icon="🎉" text="No hay tareas pendientes" />}
    {misTurnos.length > 0 && !buscando && <section style={{ marginBottom: 20 }}><h2 style={{ fontSize: 14, margin: "0 0 8px" }}>📅 Turnos que vienen ({misTurnos.length})</h2>
      {misTurnos.map(t => <div key={t.id} style={{ ...cardStyle, padding: 12, marginBottom: 6 }}><b style={{ color: C.accent }}>{fmtTurno(t.inicio)}</b> · {t.minutos} min<div>{t.marca} {t.modelo} · {t.servicio}</div>{t.detalle && <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)" }}>{t.detalle}</div>}</div>)}</section>}
    {grupos.map(([g, titulo]) => { const l = lista.filter(t => t.grupo === g); return l.length > 0 && <section key={g} style={{ marginBottom: 20 }}>
      <h2 style={{ fontSize: 14, margin: "0 0 8px" }}>{titulo} ({l.length})</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{l.map(t => { const tarde = estaDemorada(t.r), d = diasEnArea(t.r); return <div key={t.r.id} style={{ ...cardStyle, padding: 14, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", borderLeft: `4px solid ${ordenUrgente(t.r) ? ROJO : AREA[areaDe(t.r)].color}`, ...(tarde ? { background: "rgba(255,77,109,.12)" } : {}) }}>
        <div onClick={() => { setBusca(""); setAbierta(t.r.id) }} style={{ flex: 1, minWidth: 200, cursor: "pointer" }}><div style={{ fontWeight: 800, fontSize: 15 }}><button type="button" aria-label={`Ver la orden ${t.r.nro_orden}`} style={{ background: "none", border: "none", padding: "4px 0", color: C.text, font: "inherit", cursor: "pointer", textAlign: "left" }}>{t.r.marca} {t.r.modelo} ›</button> <span style={badgeStyle(ESTADO_COLOR[t.r.estado])}>{estadoTexto(t.r.estado)}</span> {ordenUrgente(t.r) && <Urgente x={t.r} />}</div><div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)" }}>{(todos || buscando) && <b style={{ color: t.r.operario_id ? C.text : C.warn }}>👤 {nombreDe(t.r.operario_id)}{g !== "listo" && falta(ops.find(o => o.id === t.r.operario_id)) && <span style={{ color: C.warn }}> (hoy no está)</span>} · </b>}<b style={{ color: C.text }}>{t.r.cliente_nombre || "Sin nombre"}</b> · {t.r.nro_orden} · {t.r.tipo} · {d ? `${d} día${d > 1 ? "s" : ""}` : "hoy"}{tarde && " ⏰"}</div>{t.nota && <div style={{ fontSize: 12, fontWeight: 700, marginTop: 3 }}>{t.nota}</div>}{g === "hacer" && (() => { const p = progreso(tipoGuia(t.r), avances, t.r.id), m = minutosDe(trabajos.filter(x => x.reparacion_id === t.r.id)); return (p.hechos > 0 || m > 0) && <div style={{ fontSize: 12, marginTop: 3, color: curso?.reparacion_id === t.r.id ? C.accent : "var(--c-sub,#a3a9bf)" }}>{curso?.reparacion_id === t.r.id ? "⏱ En marcha" : "⏸ En pausa"} · {duracion(m)} · paso {p.hechos} de {p.total}</div> })()}</div>
        {g === "hacer" && !t.r.urgente && perfil.operario_id === t.r.operario_id && !puede(perfil, "recepcion") && <button style={{ ...ghostButtonStyle, padding: "8px 11px" }} title="Pedir prioridad" aria-label={`Pedir prioridad para ${t.r.nro_orden}`} onClick={() => prioridad(t.r)}>🔥</button>}
        {g === "listo" && ["Listo", "Sin solución"].includes(t.r.estado) && estadosPara(t.r, perfil).includes("Listo para retirar") && <button style={primaryButtonStyle} onClick={() => cambiarEstado(t.r, "Listo para retirar")}>Listo para retirar</button>}
        {g === "listo" && puede(perfil, "recepcion") && t.r.cliente_tel && <button style={{ ...ghostButtonStyle, color: "#25d366", borderColor: "#25d366" }} onClick={() => props.avisarCliente(t.r)}>📲 Avisarle</button>}
        {g === "listo" && estadosPara(t.r, perfil).includes("Entregado") && <button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => cambiarEstado(t.r, "Entregado")}>✅ Entregar</button>}
        <button style={g === "hacer" ? primaryButtonStyle : ghostButtonStyle} onClick={() => abrir(t)}>{g === "hacer" && t.r.operario_id !== perfil.operario_id && puede(perfil, "administrar") ? "Intervenir" : t.accion}</button>
        <YaNoEsta {...{ perfil, cambiarEstado }} r={t.r} cancelarOrden={props.cancelarOrden} onListo={() => abierta === t.r.id && setAbierta(null)} />
      </div> })}</div>
    </section> })}
  </div>
}
