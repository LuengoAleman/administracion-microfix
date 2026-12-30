import { Condiciones } from "../components/common/Condiciones.jsx"
import { useEffect, useRef, useState } from "react"
import { usa } from "../logic/versiones.js"
import { AvisoRepuesto } from "../components/common/AvisoRepuesto.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { BuscadorModelo } from "../components/equipo/BuscadorModelo.jsx"
import { Reconocer } from "../components/equipo/Reconocer.jsx"
import { DatoUrgente, MarcarUrgente, ROJO, Urgente } from "../components/urgente/Urgente.jsx"
import { EstadoEquipo } from "../components/equipo/EstadoEquipo.jsx"
import { FotoConMarcas } from "../components/equipo/FotoConMarcas.jsx"
import { SIN_MODELO } from "../logic/compras.js"
import { CARA, leerEstado, resumenMarcas } from "../logic/marcas.js"
import { NoSeGuardo } from "../components/common/NoSeGuardo.jsx"
import { OrdenServicio } from "../components/orden/OrdenServicio.jsx"
import { AREA } from "../config/areas.js"
import { PreguntarAcceso, SIN_ACCESO } from "../components/equipo/Acceso.jsx"
import { SeEntrego } from "../components/equipo/SeEntrego.jsx"
import { PruebaRecepcion } from "../components/equipo/PruebaRecepcion.jsx"
import { DetalleYReparacion } from "../components/equipo/DetalleYReparacion.jsx"
import { A_DIAGNOSTICAR, faltaAcceso, nivelRecepcion, pruebaCompleta, reparacionesDe, responder, sinReparar, textoAcceso, textoPrueba, unirReparaciones } from "../logic/recepcion.js"
import { clienteMarcado, conMouse } from "../logic/teclado.js"
import { areaPorTipo, elegirOperario, estaActiva } from "../logic/areas.js"
import { falta, nombreCon } from "../logic/presencia.js"
import { EMPTY_REPARACION, nextOrderNumber } from "../logic/reparaciones.js"
import { consultarRepuesto } from "../logic/repuestos.js"
import { buscarClientes } from "../logic/taller.js"
import { subirFoto } from "../services/fotosService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { guardarAcceso } from "../services/reparacionesService.js"
import { updateTurno } from "../services/turnosService.js"
import { ponePrecios, puede } from "../logic/acceso.js"
import { conDescuento, precioLista } from "../logic/precios.js"
import { notaEntrega } from "../logic/envios.js"
import { MEDIOS, recalcular } from "../logic/cierre.js"
import { CostoRepuesto } from "../components/orden/CostoRepuesto.jsx"
import { MontoInput } from "../components/common/MontoInput.jsx"
import { registrarCaja } from "../services/cajaService.js"
import { textoError } from "../utils/errores.js"
import { fmtMoney, primerNombre, today } from "../utils/formatters.js"

const elegido = { borderColor: C.accent, background: C.surface2, boxShadow: `inset 3px 0 ${C.accent}` }
const PASOS = ["Cliente", "Equipo", "Falla", "Confirmar"]
const grande = { ...inputStyle, fontSize: 16, padding: 12 }
const grilla = { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }

const REC = { prueba: {}, nota: "", entregado: "", confirmado: false, acceso: SIN_ACCESO }

// Ingreso guiado para la asistente: cliente, equipo, falla y orden lista.
export function Ingreso({ clients, reps, ops, stock, precios, guardarOrden, toast, uid, servicios, turno, setTurnos, perfil, reload, cancelarOrden, avisarAlSalir, setTab, guia, repTypes, recargarGuia }) {
  const vacia = () => ({ ...EMPTY_REPARACION, fecha: today() })
  const delTurno = () => { const c = clients.find(x => x.id === turno.cliente_id); return { ...vacia(), cliente_id: c?.id || "", cliente_nombre: c?.nombre || turno.cliente_nombre, cliente_dni: turno.cliente_dni, cliente_tel: turno.cliente_tel, cliente_email: c?.email || "", turno_id: turno.id, marca: turno.marca || "", modelo: turno.modelo === SIN_MODELO ? "" : turno.modelo, tipo: turno.tipo, area: areaPorTipo(turno.tipo), operario_id: elegirOperario(ops, reps, areaPorTipo(turno.tipo), turno.operario_id) || "", descripcion: turno.detalle || "", notas: notaEntrega(turno.retiro), sena: turno.comprobante || turno.mp_pagado ? turno.sena : 0, precio_total: (Number(turno.precio_inicial) || 0) + (Number(turno.express_costo) || 0), precio_mo: turno.precio_inicial || 0, condiciones: turno.condiciones || "", urgente: !!turno.express, urgente_motivo: turno.express ? "Pagó el servicio express" : "", urgente_hasta: turno.express ? turno.entrega_desde || new Date(new Date(turno.inicio).getTime() + turno.minutos * 60000).toISOString() : null, recargo: Number(turno.express_costo) || 0 } }
  const [medio, setMedio] = useState("Efectivo")
  const [explicado, setExplicado] = useState(!!turno)
  const [paso, setPaso] = useState(turno ? 1 : 0)
  const [form, setForm] = useState(() => turno ? delTurno() : vacia())
  const [busca, setBusca] = useState("")
  const [nuevo, setNuevo] = useState(!!turno)
  const [urge, setUrge] = useState(false)
  const [marcado, setMarcado] = useState(null)
  // Lo que recepción prueba y ve, y lo que se le devuelve al cliente
  const [rec, setRec] = useState(REC)
  const [aPresupuestar, setAPresupuestar] = useState(!!turno && !Number(turno.precio_inicial))
  const caja = useRef(null)
  // En la computadora, cada paso arranca con el cursor en lo primero que se completa
  useEffect(() => { if (conMouse()) caja.current?.querySelector("[data-primero]")?.focus() }, [paso, nuevo])
  const [fotos, setFotos] = useState({ frente: null, dorso: null })
  const [sinFoto, setSinFoto] = useState("")
  const [etiqueta, setEtiqueta] = useState(false)
  const gremio = (form.cliente_id ? clients.find(c => c.id === form.cliente_id)?.tipo : form.cliente_tipo) === "gremio"
  const foto = fotos.dorso?.blob
  const mojado = leerEstado(form.estado_equipo).sel.includes("Mojado"), nivel = nivelRecepcion(guia, perfil), reparaciones = reparacionesDe(form.tipo)
  const recepcion = { prueba: mojado ? {} : rec.prueba, nota: rec.nota.trim(), entregado: rec.entregado, devuelto: rec.confirmado, acceso: { modo: rec.acceso.modo, acepta: rec.acceso.acepta }, mojado, nivel, completa: rec.confirmado && pruebaCompleta(nivel, rec.prueba, mojado) }
  const danos = resumenMarcas(Object.entries(fotos).map(([cara, f]) => ({ cara, marcas: f?.marcas })))
  const [guardando, setGuardando] = useState(false)
  const [fallo, setFallo] = useState("")
  const [lento, setLento] = useState(false)
  // Lo que falta se marca en rojo si igual tocan el botón
  const [insiste, setInsiste] = useState(false)
  useEffect(() => { if (!guardando) return setLento(false); const t = setTimeout(() => setLento(true), 8000); return () => clearTimeout(t) }, [guardando])
  const [hecha, setHecha] = useState(null)
  const poner = cambios => setForm(f => ({ ...f, ...cambios }))
  const campo = k => ({ "aria-label": k, value: form[k] || "", onChange: e => poner({ [k]: e.target.value }), style: grande })
  const encontrados = buscarClientes(clients, busca)
  const anteriores = form.cliente_id ? reps.filter(r => r.cliente_id === form.cliente_id) : []
  const area = form.area || areaPorTipo(form.tipo || A_DIAGNOSTICAR)
  const repuesto = consultarRepuesto(form, stock, reps)
  const carga = o => reps.filter(r => r.operario_id === o.id && estaActiva(r)).length

  function usarCliente(c) { poner({ cliente_id: c.id, cliente_nombre: c.nombre, cliente_dni: c.dni || "", cliente_tel: c.telefono || "", cliente_email: c.email || "" }); setNuevo(true) }
  function elegirCliente(c) { usarCliente(c); if (c.nombre && (c.dni || c.telefono)) setPaso(1) }
  const enLista = marcado ?? clienteMarcado(encontrados, busca)
  function teclaCliente(e) {
    if (busca.trim().length < 2) return
    if (e.key === "ArrowDown") { e.preventDefault(); setMarcado(Math.min(enLista + 1, encontrados.length)) }
    if (e.key === "ArrowUp") { e.preventDefault(); setMarcado(Math.max(enLista - 1, 0)) }
    if (e.key === "Enter") { e.preventDefault(); encontrados[enLista] ? elegirCliente(encontrados[enLista]) : clienteNuevo() }
  }
  function clienteNuevo() {
    const d = busca.replace(/\D/g, ""), esNumero = d.length >= 6
    poner({ cliente_id: "", cliente_nombre: esNumero ? "" : busca.trim(), cliente_dni: esNumero && d.length <= 8 ? d : "", cliente_tel: d.length > 8 ? d : "", cliente_email: "" }); setNuevo(true)
  }
  const pct = gremio && usa(perfil, "gremio") ? Number(guia?.gremio_descuento) || 0 : 0
  const lista = precioLista(precios, form.tipo, form.marca, form.modelo)
  const valorDe = (tipo, m) => Number(precioLista(precios, tipo, m.marca, m.modelo)?.precio || servicios.find(x => x.activo && x.tipo === tipo)?.precio_inicial) || 0
  const sinValor = reparaciones.filter(t => !valorDe(t, form))
  const conPrecio = (tipo, m) => { const n = reparacionesDe(tipo).reduce((a, t) => a + valorDe(t, m), 0), x = conDescuento(n, pct); return { costo_pieza: 0, proveedor_pieza: "", calidad_pieza: "", precio_mo: x, precio_total: x + (x > 0 || turno ? Number(form.recargo) || 0 : 0) } }
  // Si cambia el tipo de cliente con la falla ya elegida, se recalcula el precio
  useEffect(() => { if (form.tipo && !hecha) poner(conPrecio(form.tipo, form)) }, [pct])
  const ponerValor = v => poner({ precio_mo: Math.max(0, v - (Number(form.costo_pieza) || 0)), precio_total: v + (v > 0 || turno ? Number(form.recargo) || 0 : 0) })
  // Lo que paga el cliente sin el recargo: incluye el repuesto
  const valor = Math.max(0, (Number(form.precio_total) || 0) - (Number(form.recargo) || 0))
  const elegirModelo = m => poner({ marca: m.marca, modelo: m.modelo, ...(form.tipo ? conPrecio(form.tipo, m) : {}) })
  // Una o varias reparaciones: la primera define el área y el repuesto. Ninguna: lo mira un técnico
  function alternarReparacion(t, areaPropia) {
    const l = reparaciones.includes(t) ? reparaciones.filter(x => x !== t) : [...reparaciones, t], tipo = unirReparaciones(l), a = (l[0] === t && areaPropia) || (l[0] && l[0] === reparaciones[0] && form.area) || areaPorTipo(tipo || A_DIAGNOSTICAR)
    setAPresupuestar(false); setExplicado(false)
    poner({ tipo, area: a, operario_id: elegirOperario(ops, reps, a) || "", condiciones: [...new Set(l.map(x => servicios.find(y => y.activo && y.tipo === x)?.condiciones).filter(Boolean))].join("\n\n"), ...conPrecio(tipo, form) })
  }
  useEffect(() => { if (paso === 2 && !form.tipo && !form.area) poner({ area: areaPorTipo(A_DIAGNOSTICAR), operario_id: elegirOperario(ops, reps, areaPorTipo(A_DIAGNOSTICAR)) || "" }) }, [paso])
  function alResponder(id, v) { const x = responder(rec.prueba, form.estado_equipo, id, v); setRec(y => ({ ...y, prueba: x.prueba })); poner({ estado_equipo: x.estado }) }
  const pendiente = [
    !form.cliente_nombre?.trim() ? "Falta el nombre" : !form.cliente_dni && !form.cliente_tel ? "Falta el DNI o el teléfono" : "",
    !(fotos.frente && fotos.dorso) && !sinFoto ? "Faltan las fotos de los dos lados" : !form.modelo ? "Falta el modelo" : !rec.confirmado ? "Confirmá qué se entregó al cliente" : "", (!form.tipo ? (form.descripcion?.trim() || rec.nota.trim() ? "" : "Escribí qué cuenta el cliente o qué ves vos") : !valor && !aPresupuestar ? "Escribí el valor, o marcá que se presupuesta después" : "") || faltaAcceso(rec.acceso), form.condiciones && !explicado ? "Falta explicar las condiciones" : "",
  ][paso]
  useEffect(() => setInsiste(false), [paso, pendiente])
  async function confirmar() {
    setGuardando(true); setFallo("")
    const { data, error, errorCompra, comprar } = await guardarOrden({ ...form, tipo: form.tipo || A_DIAGNOSTICAR, recepcion, notas: [form.notas, sinFoto && `Ingresó sin las dos fotos: ${sinFoto.toLowerCase()}.`].filter(Boolean).join("\n"), area, nro_orden: nextOrderNumber(reps) })
    if (error) { setGuardando(false); return setFallo(textoError(error)) }
    // Desde acá la orden ya existe: si algo más falla se avisa, pero no se vuelve a cargar
    try {
    for (const [cara, f] of Object.entries(fotos)) {
      if (!f) continue
      const { error: e } = await subirFoto({ blob: f.blob, marcas: f.marcas, cara, negocio: uid, reparacion_id: data.id, momento: "ingreso" })
      if (e) toast(`La orden se guardó, pero la foto de ${CARA[cara].toLowerCase()} no. Subila desde Reparaciones, en «Orden y fotos».`, "err")
    }
    if (rec.acceso.modo === "deja") {
      const { error: e } = await guardarAcceso(data.id, rec.acceso)
      if (e) toast("La orden se guardó, pero la clave del equipo no. Cargala desde Reparaciones.", "err")
    }
    if (errorCompra) toast(`La orden se guardó, pero la compra no. ${textoError(errorCompra)}`, "err")
    if (!turno && Number(form.sena) > 0) {
      const { error: e } = await registrarCaja({ monto: form.sena, medio, concepto: `Seña ${data.nro_orden} · ${data.cliente_nombre}`, reparacion: data.id })
      if (e) toast("La orden se guardó, pero la seña no entró a la caja. Cargala desde Reparaciones.", "err")
    }
    if (turno) {
      const { data: t, error: e } = await updateTurno(turno.id, { estado: "Cumplido", reparacion_id: data.id })
      if (e) toast("La orden se guardó, pero el turno sigue abierto. Marcalo en Turnos.", "err"); else setTurnos(ts => ts.map(x => x.id === t.id ? t : x))
    }
    if (turno || Number(form.sena) > 0) reload()
    } catch (e) { console.error(e); toast(`La orden ${data.nro_orden} se guardó, pero algo quedó a medias. Revisá las fotos y la seña en Reparaciones.`, "err") }
    setGuardando(false); setHecha({ ...data, comprar }); recargarGuia?.()
  }
  function otra() { setForm(vacia()); setPaso(0); setBusca(""); setNuevo(false); setFotos({ frente: null, dorso: null }); setRec(REC); setHecha(null); setExplicado(false); setSinFoto(""); setEtiqueta(false); setMarcado(null); setAPresupuestar(false) }
  // Gremio: varios equipos del mismo cliente, uno atrás del otro
  function otraIgual() { const c = clients.find(x => x.id === hecha.cliente_id); otra(); if (c) { usarCliente(c); setPaso(1) } }

  const sucio = !hecha && !!(turno || form.cliente_nombre || form.modelo || fotos.frente || fotos.dorso)
  useEffect(() => { avisarAlSalir(sucio ? "Este ingreso no está guardado. ¿Salir y perder lo cargado?" : ""); return () => avisarAlSalir("") }, [sucio])
  function descartar() { if (!confirm("¿Cancelar este ingreso? Se pierde lo cargado.")) return; avisarAlSalir(""); if (turno) setTab("agenda"); else otra() }

  if (hecha) return <div style={{ maxWidth: 760, margin: "0 auto" }}>
    <OrdenServicio r={hecha} toast={toast}><div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginTop: 6 }}>Asignada a <b style={{ color: C.text }}>{ops.find(o => o.id === hecha.operario_id)?.nombre || "nadie todavía"}</b>{hecha.comprar && " · repuesto enviado a Compras"}</div></OrdenServicio>
    <button style={{ ...ghostButtonStyle, width: "100%", padding: 12, marginTop: 14 }} onClick={async () => { if (await cancelarOrden(hecha)) otra() }}>🚪 El cliente decidió no dejarlo</button>
    <label style={{ display: "flex", gap: 10, border: `1px solid ${etiqueta ? C.accent : C.warn}`, borderRadius: 10, padding: 14, marginTop: 12, fontWeight: 700, cursor: "pointer" }}><input type="checkbox" checked={etiqueta} onChange={e => setEtiqueta(e.target.checked)} /> El equipo ya tiene su etiqueta {hecha.nro_orden}</label>
    <button style={{ ...primaryButtonStyle, width: "100%", padding: 14, fontSize: 16, marginTop: 8, opacity: etiqueta ? 1 : .5 }} disabled={!etiqueta} onClick={otraIgual}>➕ Otro equipo de {hecha.cliente_nombre}</button>
    <button style={{ ...ghostButtonStyle, color: C.text, width: "100%", padding: 14, fontSize: 16, marginTop: 8, opacity: etiqueta ? 1 : .5 }} disabled={!etiqueta} onClick={otra}>➕ Ingresar equipo de otro cliente</button>
  </div>

  return <div style={{ maxWidth: 760, margin: "0 auto" }}>
    {turno && !turno.guardia && !turno.retira_desde && <div role="note" style={{ border: `1px solid ${C.accent}`, borderRadius: 12, padding: 14, marginBottom: 10 }}><b style={{ fontSize: 18 }}>👋 Recibilo por su nombre: {turno.contacto || turno.cliente_nombre}</b><div style={{ marginTop: 4 }}>«Hola {primerNombre(turno.contacto || turno.cliente_nombre)}, te estábamos esperando. {ops.find(o => o.id === turno.operario_id) ? `${ops.find(o => o.id === turno.operario_id).nombre.split(" ")[0]} ya sabe que venís` : "Ya sabemos qué le pasa"} por {turno.servicio.toLowerCase()} de tu {turno.modelo === SIN_MODELO ? "teléfono" : turno.modelo}.»</div>{turno.express && <div style={{ color: "#ffb347", fontWeight: 800, marginTop: 6 }}>⚡ Pagó express: pasale el equipo al técnico ahora</div>}</div>}
    {turno && <div style={{ background: C.surface2, borderRadius: 10, padding: 12, marginBottom: 14 }}>{turno.guardia ? "🚨 Guardia:" : "📅 Viene con turno:"} <b>{turno.cliente_nombre}</b> · {turno.servicio}{notaEntrega(turno.retiro) && <div style={{ fontSize: 13, marginTop: 4 }}>{notaEntrega(turno.retiro)}</div>}</div>}
    {sucio && <div style={{ textAlign: "right", marginBottom: 6 }}><button type="button" style={{ ...ghostButtonStyle, padding: "7px 12px" }} onClick={descartar}>✕ Cancelar ingreso</button></div>}
    <ol style={{ display: "flex", gap: 6, listStyle: "none", padding: 0, margin: "0 0 16px" }}>
      {PASOS.map((p, i) => <li key={p} style={{ flex: 1 }}><button disabled={i >= paso} onClick={() => setPaso(i)} aria-current={i === paso ? "step" : undefined} style={{ width: "100%", background: "none", border: "none", borderTop: `4px solid ${i <= paso ? C.accent : C.border}`, color: i === paso ? C.text : C.muted, fontWeight: i === paso ? 800 : 500, padding: "8px 0", fontSize: 13, cursor: i < paso ? "pointer" : "default", fontFamily: "inherit" }}>{i < paso ? "✓" : i + 1}. {p}</button></li>)}
    </ol>
    <div data-campos ref={caja}><div style={cardStyle}>
      {paso === 0 && (!nuevo ? <>
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>¿Quién trae el equipo?</div>
        <input aria-label="Buscar cliente" autoFocus value={busca} data-primero onKeyDown={teclaCliente} onChange={e => { setBusca(e.target.value); setMarcado(null) }} placeholder="DNI, nombre o teléfono" style={{ ...grande, fontSize: 18 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
          {encontrados.map((c, i) => <button key={c.id} aria-current={i === enLista || undefined} onClick={() => elegirCliente(c)} style={{ ...ghostButtonStyle, textAlign: "left", color: C.text, padding: 12, ...(i === enLista ? elegido : {}) }}><b>{c.nombre}</b>{c.tipo === "gremio" && usa(perfil, "gremio") && <span style={{ color: C.warn, fontSize: 12 }}> · Gremio</span>} <span style={{ color: C.muted }}>{[c.dni && `DNI ${c.dni}`, c.telefono].filter(Boolean).join(" · ")}</span></button>)}
          {busca.trim().length > 1 && <><button aria-current={enLista === encontrados.length || undefined} onClick={clienteNuevo} style={{ ...ghostButtonStyle, color: C.accent, fontWeight: 800, padding: 12, ...(enLista === encontrados.length ? elegido : {}) }}>➕ Cliente nuevo</button><div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)" }}>↑ ↓ para elegir, Enter para aceptar</div></>}
        </div>
      </> : <>
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>{form.cliente_id ? "Cliente ya registrado" : "Cliente nuevo"}</div>
        {!form.cliente_id && usa(perfil, "gremio") && <div role="group" aria-label="Tipo de cliente" style={{ display: "flex", gap: 8, marginBottom: 12 }}>{[["final", "Cliente final"], ["gremio", "Gremio (técnico o local)"]].map(([k, t]) => { const si = (form.cliente_tipo || "final") === k; return <button key={k} type="button" aria-pressed={si} onClick={() => poner({ cliente_tipo: k })} style={{ ...ghostButtonStyle, color: C.text, padding: "11px 14px", ...(si ? { borderColor: C.accent, background: C.surface2 } : {}) }}>{t}</button> })}</div>}
        <div style={grilla}>
          <FieldGroup label="Nombre y apellido"><input data-primero={!form.cliente_nombre || undefined} {...campo("cliente_nombre")} readOnly={!!form.cliente_id} /></FieldGroup>
          <FieldGroup label="DNI"><input data-primero={!!form.cliente_nombre && !form.cliente_dni || undefined} {...campo("cliente_dni")} inputMode="numeric" /></FieldGroup>
          <FieldGroup label="WhatsApp"><input {...campo("cliente_tel")} type="tel" placeholder="11 2345 6789" /></FieldGroup>
        </div>
        <button style={{ ...ghostButtonStyle, marginTop: 10 }} onClick={() => { setNuevo(false); poner({ cliente_id: "" }) }}>Buscar otro cliente</button>
      </>)}

      {paso === 1 && <>
        <div style={{ fontSize: 18, fontWeight: 800 }}>¿Qué equipo es?</div>
        <p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "4px 0 12px" }}>Sacale una foto de cada lado, sin funda, y marcá los daños delante del cliente. Con la del dorso buscamos el modelo.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 14 }}>
          {Object.keys(CARA).map(c => <FotoConMarcas key={c} cara={c} valor={fotos[c]} onCambio={v => setFotos(x => ({ ...x, [c]: v }))} toast={toast} />)}
        </div>
        {foto && <Reconocer key={foto.size} foto={foto} gerente={perfil.rol === "gerente"} reps={reps} modelo={form.modelo} onElegir={elegirModelo} />}
        {!(fotos.frente && fotos.dorso) && <div style={{ marginTop: 12 }}><FieldGroup label="¿No podés sacar las dos fotos?"><select aria-label="Motivo sin foto" value={sinFoto} onChange={e => setSinFoto(e.target.value)} style={grande}><option value="">Elegí el motivo para seguir</option><option>La cámara no funciona</option><option>El equipo vino desarmado</option><option>El cliente no quiso</option></select></FieldGroup></div>}
        <div style={{ marginTop: 16 }}><EstadoEquipo valor={form.estado_equipo} onCambio={estado_equipo => poner({ estado_equipo })} /></div>
        <div style={{ marginTop: 16 }}><BuscadorModelo data-primero marca={form.marca} modelo={form.modelo === SIN_MODELO ? "" : form.modelo} onElegir={m => { elegirModelo(m); if (conMouse()) setTimeout(() => caja.current?.querySelector("[aria-label=imei]")?.focus()) }} /></div>
        <details style={{ marginTop: 10 }}><summary style={{ cursor: "pointer", color: C.accent }}>No sé qué modelo es</summary><ol style={{ lineHeight: 1.75, paddingLeft: 22 }}><li><b>Si enciende:</b> iPhone, en Configuración, General, Información. Android, en Ajustes, Acerca del teléfono.</li><li><b>Si no enciende:</b> mirá atrás, en letra chica, o en la bandeja del chip.</li><li><b>Con la foto del dorso:</b> usá el botón para buscar parecidos.</li><li>Preguntale al cliente si tiene la caja o la factura.</li></ol>
          <button type="button" style={{ ...ghostButtonStyle, color: C.text }} onClick={() => elegirModelo({ marca: form.marca, modelo: SIN_MODELO })}>Dejarlo para que lo identifique el técnico</button></details>
        {form.modelo === SIN_MODELO && <p style={{ color: C.warn, margin: "8px 0 0" }}>Queda como «{SIN_MODELO}» y aparece en las órdenes para completar.</p>}
        <div style={{ ...grilla, marginTop: 14 }}>
          <FieldGroup label="IMEI (opcional, *#06#)"><input {...campo("imei")} inputMode="numeric" maxLength={17} /></FieldGroup>
        </div>
        <div style={{ marginTop: 14 }}><SeEntrego entregado={rec.entregado} queda={form.accesorios} confirmado={rec.confirmado} onCambio={c => { setRec(x => ({ ...x, entregado: c.entregado, confirmado: c.confirmado })); poner({ accesorios: c.queda }) }} /></div>
        {anteriores.length > 0 && <div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginTop: 12 }}>Ya trajo: {anteriores.slice(0, 4).map(r => <button key={r.id} onClick={() => { elegirModelo(r); poner({ imei: r.imei || "" }) }} style={{ ...ghostButtonStyle, padding: "4px 10px", fontSize: 12, marginLeft: 6, color: C.accent }}>{r.marca} {r.modelo}</button>)}</div>}
      </>}

      {paso === 2 && <>
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>Descripción de la falla</div>
        <div style={{ marginBottom: 14 }}><FieldGroup label="Lo que cuenta el cliente"><textarea data-primero {...campo("descripcion")} style={{ ...grande, minHeight: 70 }} placeholder="Se cayó ayer y dejó de cargar..." /></FieldGroup></div>
        <PruebaRecepcion nivel={nivel} guia={guia} prueba={rec.prueba} mojado={mojado} onResponder={alResponder} />
        <PreguntarAcceso valor={rec.acceso} onCambio={acceso => setRec(x => ({ ...x, acceso }))} />
        <DetalleYReparacion estado={form.estado_equipo} tipo={form.tipo} repTypes={repTypes} onEstado={estado_equipo => poner({ estado_equipo })} onAlternar={alternarReparacion} />
        <FieldGroup label="Lo que ves vos (le llega al técnico, el cliente no lo ve)"><textarea aria-label="Lo que ve recepción" value={rec.nota} maxLength={600} onChange={e => setRec(x => ({ ...x, nota: e.target.value }))} style={{ ...grande, minHeight: 70 }} placeholder="El conector tiene pelusa. Con otro cable carga lento..." /></FieldGroup>
        {!form.tipo && <p style={{ margin: "12px 0 0", color: "var(--c-sub,#a3a9bf)" }}>Sin reparación elegida: entra «{A_DIAGNOSTICAR}», lo revisa un técnico y después se le pasa el precio.</p>}
        {reparaciones.length > 1 && consultarRepuesto({ ...form, tipo: reparaciones[0] }, stock, reps).estado !== "no_lleva" && usa(perfil, "repuestos") && <p style={{ margin: "12px 0 0", color: C.warn, fontSize: 14 }}>El repuesto que se reserva solo es el de {reparaciones[0].toLowerCase()}. El de {reparaciones.slice(1).join(" y ").toLowerCase()} pedilo en Compras.</p>}
        {(urge ? <MarcarUrgente orden={form} reps={reps} conRecargo onCerrar={() => setUrge(false)} onGuardar={c => { poner({ ...c, recargo: c.recargo || 0, precio_total: valor + (c.recargo || 0) }); setUrge(false) }} /> : form.urgente ? <div style={{ marginTop: 12 }}><Urgente x={form} /> <button type="button" style={{ ...ghostButtonStyle, padding: "4px 10px", marginLeft: 6 }} onClick={() => setUrge(true)}>Cambiar</button><DatoUrgente x={form} /></div> : <button type="button" style={{ ...ghostButtonStyle, marginTop: 12, color: ROJO, borderColor: ROJO }} onClick={() => setUrge(true)}>🔥 Es urgente</button>)}
        <div style={{ marginTop: 12 }}>{form.tipo && <><div style={{ marginBottom: 12 }}>
          <FieldGroup label="Valor de la reparación ($)"><MontoInput aria-label="Valor de la reparación" value={valor} onChange={v => { ponerValor(v); if (v) setAPresupuestar(false) }} style={{ ...grande, fontSize: 20, fontWeight: 800, color: C.accent, maxWidth: 260 }} /></FieldGroup>
          <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "6px 0" }}>{reparaciones.length > 1 && sinValor.length ? `Falta sumar ${sinValor.join(" y ").toLowerCase()}: no está en la lista de precios.` : lista || (reparaciones.length > 1 && valor > 0) ? "Sale de tu lista de precios. Lo podés cambiar para esta orden." : valor > 0 ? "Vale solo para esta orden: no cambia la lista de precios." : "Esta reparación no está en la lista de precios: escribí el valor."}{pct > 0 && <span style={{ color: C.warn }}> Gremio: {lista ? `ya tiene ${pct}% menos` : `le corresponde ${pct}% menos`}.</span>}</div>
          {!valor && <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", fontWeight: 700, padding: "6px 0" }}><input type="checkbox" checked={aPresupuestar} onChange={e => setAPresupuestar(e.target.checked)} /> Todavía no se sabe: se presupuesta después de revisarlo</label>}
          {Number(form.recargo) > 0 && valor > 0 && <div style={{ fontWeight: 700, marginBottom: 6 }}>Total con el recargo por urgencia: <span style={{ color: C.accent }}>{fmtMoney(form.precio_total)}</span></div>}
          {lista?.precio_mejor && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{[["Compatible", conDescuento(lista.precio, pct)], ["Calidad superior", conDescuento(lista.precio_mejor, pct)]].map(([n, v]) => <button key={n} type="button" aria-pressed={valor === Number(v)} onClick={() => ponerValor(Number(v))} style={{ ...ghostButtonStyle, color: C.text, ...(valor === Number(v) ? { borderColor: C.accent, background: C.surface2 } : {}) }}>{n}: {fmtMoney(v)}</button>)}</div>}
          {usa(perfil, "repuestos") && ponePrecios(perfil) && <details style={{ marginTop: 12 }} open={Number(form.costo_pieza) > 0 || undefined}><summary style={{ cursor: "pointer", color: C.accent, fontWeight: 700, marginBottom: 10 }}>🏪 Repuesto: costo y proveedor{Number(form.costo_pieza) > 0 && ` · mano de obra ${fmtMoney(form.precio_mo)}`}</summary><CostoRepuesto tipo={reparaciones[0] || form.tipo} marca={form.marca} modelo={form.modelo} costo={form.costo_pieza} proveedor={form.proveedor_pieza} calidad={form.calidad_pieza} valor={valor} onCambio={c => setForm(x => recalcular(x, c))} /></details>}</div><AvisoRepuesto oculto={!usa(perfil, "repuestos")} info={repuesto} form={form} onCambio={v => poner({ sin_repuesto: v })} /></>}
          <div style={grilla}>
            <FieldGroup label={`Lo repara · ${AREA[area].label}`}><select aria-label="Operario" value={form.operario_id || ""} onChange={e => poner({ operario_id: e.target.value })} style={grande}><option value="">Sin asignar</option>{ops.map(o => <option key={o.id} value={o.id} disabled={falta(o)}>{nombreCon(o)} ({carga(o)} en curso)</option>)}</select>{ops.some(o => o.area === area) && ops.filter(o => o.area === area).every(falta) && <div style={{ color: C.warn, fontSize: 13, marginTop: 4 }}>Hoy no está nadie de {AREA[area].label}.{form.operario_id ? " Te proponemos a quien está más libre." : " Entra sin técnico y lo asignás después."}</div>}</FieldGroup>
            {!turno && puede(perfil, "caja") && <FieldGroup label="Seña ($)"><div style={{ display: "flex", gap: 6 }}><MontoInput aria-label="Seña" value={form.sena} onChange={v => poner({ sena: v })} style={grande} />{Number(form.sena) > 0 && <select aria-label="Medio de la seña" value={medio} onChange={e => setMedio(e.target.value)} style={grande}>{MEDIOS.map(m => <option key={m}>{m}</option>)}</select>}</div></FieldGroup>}
          </div></div>
      </>}

      {paso === 3 && <>
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>¿Está todo bien?</div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          <div style={{ lineHeight: 1.8 }}><div><b>{form.cliente_nombre}</b>{gremio && usa(perfil, "gremio") && " · Gremio"} · {[form.cliente_dni && `DNI ${form.cliente_dni}`, form.cliente_tel].filter(Boolean).join(" · ")}</div><div><b>{form.marca} {form.modelo}</b></div><div>Se lleva: <b>{rec.entregado || "nada"}</b> · Queda acá: <b>{form.accesorios ? `el equipo y ${form.accesorios.toLowerCase()}` : "solo el equipo"}</b></div>{form.estado_equipo && <div>Llega: <b>{form.estado_equipo}</b></div>}{danos ? <div style={{ color: C.warn }}>⚠️ {danos}</div> : (!fotos.frente || !fotos.dorso) && <div style={{ color: C.muted, fontSize: 13 }}>Falta la foto de {!fotos.frente && !fotos.dorso ? "frente y dorso" : !fotos.frente ? "frente" : "dorso"}. Te respalda si después hay un reclamo.</div>}<div>Se repara: <b>{form.tipo || A_DIAGNOSTICAR}</b></div>{sinReparar(form.estado_equipo, form.tipo).length > 0 && <div>Queda anotado, sin reparar: {sinReparar(form.estado_equipo, form.tipo).join(", ").toLowerCase()}</div>}{form.descripcion && <div>Cuenta el cliente: {form.descripcion}</div>}<div>Acceso: {textoAcceso(recepcion)}</div>{textoPrueba(recepcion) && <div>Prueba: {textoPrueba(recepcion)}</div>}{!pruebaCompleta(nivel, rec.prueba, mojado) && <div style={{ color: C.warn }}>Falta terminar la prueba con el cliente. Podés seguir igual.</div>}{rec.nota.trim() && <div>Recepción vio: {rec.nota}</div>}<div style={{ color: AREA[area].color, fontWeight: 700 }}>{AREA[area].icon} {AREA[area].label} · {ops.find(o => o.id === form.operario_id)?.nombre || "Sin asignar"}</div><div>Valor: <b style={{ color: valor > 0 ? undefined : C.warn }}>{valor > 0 ? fmtMoney(form.precio_total) : "a presupuestar"}</b></div>{form.sena > 0 && <div>Seña: <b>{fmtMoney(form.sena)}</b></div>}</div>
        </div>
        {form.condiciones && <div style={{ marginTop: 14, border: `1px solid ${C.warn}`, borderRadius: 10, padding: 14 }}>
          <b>Explicale al cliente:</b><Condiciones texto={form.condiciones} style={{ lineHeight: 1.7 }} />
          <label style={{ display: "flex", gap: 8, marginTop: 10, fontWeight: 700, cursor: "pointer" }}><input data-primero type="checkbox" checked={explicado} onChange={e => setExplicado(e.target.checked)} /> Se lo expliqué y está de acuerdo</label>
        </div>}
      </>}
    </div>
    <NoSeGuardo motivo={fallo} />
    {lento && <p role="status" style={{ color: C.warn, fontWeight: 700 }}>Está tardando más de lo normal. No cierres esta página: te avisamos si se guardó.</p>}
    <div style={{ display: "flex", gap: 10, marginTop: 14, alignItems: "center" }}>
      {paso > 0 && <button style={{ ...ghostButtonStyle, padding: "14px 18px" }} onClick={() => setPaso(p => p - 1)}>Atrás</button>}
      <div role={insiste ? "alert" : undefined} style={{ flex: 1, textAlign: "right", color: insiste ? "#ff8fa3" : C.warn, fontSize: insiste ? 17 : 14, fontWeight: 700 }}>{(paso > 0 || nuevo) && pendiente && (insiste ? `👉 No podés seguir: ${pendiente[0].toLowerCase()}${pendiente.slice(1)}` : pendiente)}</div>
      {(paso > 0 || nuevo) && <button data-principal={paso === 3 ? "guarda" : "avanza"} data-primero={paso === 3 && (!form.condiciones || explicado) || undefined} style={{ ...primaryButtonStyle, padding: "14px 28px", fontSize: 16, opacity: pendiente || guardando ? .5 : 1 }} disabled={guardando} onClick={() => pendiente ? setInsiste(true) : paso === 3 ? confirmar() : setPaso(p => p + 1)}>{paso === 3 ? guardando ? "Guardando..." : "Crear orden" : "Siguiente"}</button>}
    </div></div>
  </div>
}
