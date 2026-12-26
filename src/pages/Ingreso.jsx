import { useEffect, useMemo, useState } from "react"
import { AvisoRepuesto } from "../components/common/AvisoRepuesto.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { NumInput } from "../components/common/NumInput.jsx"
import { BuscadorModelo } from "../components/equipo/BuscadorModelo.jsx"
import { Reconocer } from "../components/equipo/Reconocer.jsx"
import { SacarFoto } from "../components/equipo/SacarFoto.jsx"
import { OrdenServicio } from "../components/orden/OrdenServicio.jsx"
import { AREA } from "../config/areas.js"
import { TIPO_REP } from "../config/catalogs.js"
import { areaPorTipo, elegirOperario, estaActiva } from "../logic/areas.js"
import { EMPTY_REPARACION, nextOrderNumber } from "../logic/reparaciones.js"
import { consultarRepuesto } from "../logic/repuestos.js"
import { buscarClientes } from "../logic/taller.js"
import { subirFoto } from "../services/fotosService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { updateTurno } from "../services/turnosService.js"
import { puede } from "../logic/acceso.js"
import { MEDIOS } from "../logic/cierre.js"
import { registrarCaja } from "../services/cajaService.js"
import { textoError } from "../utils/errores.js"
import { fmtMoney, today } from "../utils/formatters.js"

const PASOS = ["Cliente", "Equipo", "Falla", "Confirmar"]
const DEJA = ["Funda", "Chip", "Memoria", "Cargador", "Caja"]
const grande = { ...inputStyle, fontSize: 16, padding: 12 }
const grilla = { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 12 }

// Ingreso guiado para la asistente: cliente, equipo, falla y orden lista.
export function Ingreso({ clients, reps, ops, stock, guardarOrden, toast, uid, servicios, turno, setTurnos, perfil, reload, cancelarOrden }) {
  const vacia = () => ({ ...EMPTY_REPARACION, fecha: today() })
  const delTurno = () => { const c = clients.find(x => x.id === turno.cliente_id); return { ...vacia(), cliente_id: c?.id || "", cliente_nombre: c?.nombre || turno.cliente_nombre, cliente_dni: turno.cliente_dni, cliente_tel: turno.cliente_tel, cliente_email: c?.email || "", marca: turno.marca || "", modelo: turno.modelo, tipo: turno.tipo, area: areaPorTipo(turno.tipo), operario_id: turno.operario_id || "", descripcion: turno.detalle || "", sena: turno.comprobante ? turno.sena : 0, precio_total: turno.precio_inicial || 0, precio_mo: turno.precio_inicial || 0, condiciones: turno.condiciones || "" } }
  const [medio, setMedio] = useState("Efectivo")
  const [explicado, setExplicado] = useState(!!turno)
  const [paso, setPaso] = useState(turno ? 1 : 0)
  const [form, setForm] = useState(() => turno ? delTurno() : vacia())
  const [busca, setBusca] = useState("")
  const [nuevo, setNuevo] = useState(!!turno)
  const [foto, setFoto] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [hecha, setHecha] = useState(null)
  const poner = cambios => setForm(f => ({ ...f, ...cambios }))
  const campo = k => ({ "aria-label": k, value: form[k] || "", onChange: e => poner({ [k]: e.target.value }), style: grande })
  const vista = useMemo(() => foto && URL.createObjectURL(foto), [foto])
  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista) }, [vista])
  const encontrados = buscarClientes(clients, busca)
  const anteriores = form.cliente_id ? reps.filter(r => r.cliente_id === form.cliente_id) : []
  const area = form.area || areaPorTipo(form.tipo)
  const repuesto = consultarRepuesto(form, stock, reps)
  const carga = o => reps.filter(r => r.operario_id === o.id && estaActiva(r)).length

  function usarCliente(c) { poner({ cliente_id: c.id, cliente_nombre: c.nombre, cliente_dni: c.dni || "", cliente_tel: c.telefono || "", cliente_email: c.email || "" }); setNuevo(true) }
  function clienteNuevo() {
    const d = busca.replace(/\D/g, ""), esNumero = d.length >= 6
    poner({ cliente_id: "", cliente_nombre: esNumero ? "" : busca.trim(), cliente_dni: esNumero && d.length <= 8 ? d : "", cliente_tel: d.length > 8 ? d : "", cliente_email: "" }); setNuevo(true)
  }
  function elegirTipo(tipo) { const a = areaPorTipo(tipo); const s = servicios.find(x => x.activo && x.tipo === tipo); setExplicado(false)
    poner({ tipo, area: a, operario_id: elegirOperario(ops, reps, a) || "", condiciones: s?.condiciones || "", precio_mo: s?.precio_inicial || 0, precio_total: s?.precio_inicial || 0 }) }
  const alternar = x => { const l = (form.accesorios || "").split(", ").filter(Boolean); poner({ accesorios: (l.includes(x) ? l.filter(y => y !== x) : [...l, x]).join(", ") }) }
  const falta = [
    !form.cliente_nombre?.trim() ? "Falta el nombre" : !form.cliente_dni && !form.cliente_tel ? "Falta el DNI o el teléfono" : "",
    !form.modelo ? "Falta el modelo" : "", !form.tipo ? "Elegí la falla" : "", form.condiciones && !explicado ? "Falta explicar las condiciones" : "",
  ][paso]
  async function confirmar() {
    setGuardando(true)
    const { data, error, errorCompra, comprar } = await guardarOrden({ ...form, area, nro_orden: nextOrderNumber(reps) })
    if (error) { setGuardando(false); return toast(textoError(error), "err") }
    if (foto) {
      const { error: e } = await subirFoto({ blob: foto, negocio: uid, reparacion_id: data.id, momento: "ingreso" })
      if (e) toast("La orden se guardó, pero la foto no. Subila desde Reparaciones.", "err")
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
    setGuardando(false); setHecha({ ...data, comprar })
  }
  function otra() { setForm(vacia()); setPaso(0); setBusca(""); setNuevo(false); setFoto(null); setHecha(null); setExplicado(false) }

  if (hecha) return <div style={{ maxWidth: 760, margin: "0 auto" }}>
    <OrdenServicio r={hecha} toast={toast}><div style={{ fontSize: 13, color: "#a3a9bf", marginTop: 6 }}>Asignada a <b style={{ color: C.text }}>{ops.find(o => o.id === hecha.operario_id)?.nombre || "nadie todavía"}</b>{hecha.comprar && " · repuesto enviado a Compras"}</div></OrdenServicio>
    <button style={{ ...ghostButtonStyle, width: "100%", padding: 12, marginTop: 14 }} onClick={async () => { if (await cancelarOrden(hecha)) otra() }}>🚪 El cliente decidió no dejarlo</button>
    <button style={{ ...primaryButtonStyle, width: "100%", padding: 14, fontSize: 16, marginTop: 8 }} onClick={otra}>➕ Ingresar otro equipo</button>
  </div>

  return <div style={{ maxWidth: 760, margin: "0 auto" }}>
    {turno && <div style={{ background: C.surface2, borderRadius: 10, padding: 12, marginBottom: 14 }}>📅 Viene con turno: <b>{turno.cliente_nombre}</b> · {turno.servicio}</div>}
    <ol style={{ display: "flex", gap: 6, listStyle: "none", padding: 0, margin: "0 0 16px" }}>
      {PASOS.map((p, i) => <li key={p} style={{ flex: 1 }}><button disabled={i >= paso} onClick={() => setPaso(i)} aria-current={i === paso ? "step" : undefined} style={{ width: "100%", background: "none", border: "none", borderTop: `4px solid ${i <= paso ? C.accent : C.border}`, color: i === paso ? C.text : C.muted, fontWeight: i === paso ? 800 : 500, padding: "8px 0", fontSize: 13, cursor: i < paso ? "pointer" : "default", fontFamily: "inherit" }}>{i < paso ? "✓" : i + 1}. {p}</button></li>)}
    </ol>
    <div style={cardStyle}>
      {paso === 0 && (!nuevo ? <>
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>¿Quién trae el equipo?</div>
        <input aria-label="Buscar cliente" autoFocus value={busca} onChange={e => setBusca(e.target.value)} placeholder="DNI, nombre o teléfono" style={{ ...grande, fontSize: 18 }} />
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
          {encontrados.map(c => <button key={c.id} onClick={() => { usarCliente(c); if (c.nombre && (c.dni || c.telefono)) setPaso(1) }} style={{ ...ghostButtonStyle, textAlign: "left", color: C.text, padding: 12 }}><b>{c.nombre}</b> <span style={{ color: C.muted }}>{[c.dni && `DNI ${c.dni}`, c.telefono].filter(Boolean).join(" · ")}</span></button>)}
          {busca.trim().length > 1 && <button onClick={clienteNuevo} style={{ ...primaryButtonStyle, padding: 12 }}>➕ Cliente nuevo</button>}
        </div>
      </> : <>
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>{form.cliente_id ? "Cliente ya registrado" : "Cliente nuevo"}</div>
        <div style={grilla}>
          <FieldGroup label="Nombre y apellido"><input {...campo("cliente_nombre")} readOnly={!!form.cliente_id} /></FieldGroup>
          <FieldGroup label="DNI"><input {...campo("cliente_dni")} inputMode="numeric" /></FieldGroup>
          <FieldGroup label="WhatsApp"><input {...campo("cliente_tel")} type="tel" placeholder="11 2345 6789" /></FieldGroup>
        </div>
        <button style={{ ...ghostButtonStyle, marginTop: 10 }} onClick={() => { setNuevo(false); poner({ cliente_id: "" }) }}>Buscar otro cliente</button>
      </>)}

      {paso === 1 && <>
        <div style={{ fontSize: 18, fontWeight: 800 }}>¿Qué equipo es?</div>
        <p style={{ fontSize: 13, color: "#a3a9bf", margin: "4px 0 12px" }}>Sacale una foto a la parte trasera, sin funda, o escribí el modelo.</p>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          {vista && <img src={vista} alt="Foto del equipo" style={{ width: 110, height: 110, objectFit: "cover", borderRadius: 10 }} />}
          <SacarFoto onFoto={setFoto} texto={foto ? "Repetir foto" : "Foto de atrás"} toast={toast} />
        </div>
        {foto && <Reconocer foto={foto} reps={reps} modelo={form.modelo} onElegir={m => poner(m)} />}
        <div style={{ marginTop: 14 }}><BuscadorModelo marca={form.marca} modelo={form.modelo} onElegir={m => poner({ marca: m.marca, modelo: m.modelo })} /></div>
        <div style={{ ...grilla, marginTop: 14 }}>
          <FieldGroup label="IMEI (opcional, *#06#)"><input {...campo("imei")} inputMode="numeric" maxLength={17} /></FieldGroup>
          <FieldGroup label="¿Qué deja?"><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{DEJA.map(x => { const si = (form.accesorios || "").split(", ").includes(x); return <button key={x} type="button" aria-pressed={si} onClick={() => alternar(x)} style={{ ...ghostButtonStyle, padding: "9px 12px", ...(si ? { borderColor: C.accent, color: C.accent } : {}) }}>{x}</button> })}</div></FieldGroup>
        </div>
        {anteriores.length > 0 && <div style={{ fontSize: 12, color: "#a3a9bf", marginTop: 12 }}>Ya trajo: {anteriores.slice(0, 4).map(r => <button key={r.id} onClick={() => poner({ marca: r.marca, modelo: r.modelo, imei: r.imei || "" })} style={{ ...ghostButtonStyle, padding: "4px 10px", fontSize: 12, marginLeft: 6, color: C.accent }}>{r.marca} {r.modelo}</button>)}</div>}
      </>}

      {paso === 2 && <>
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>¿Qué le pasa?</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))", gap: 8, marginBottom: 14 }}>
          {TIPO_REP.map(t => <button key={t} aria-pressed={form.tipo === t} onClick={() => elegirTipo(t)} style={{ ...ghostButtonStyle, padding: 12, color: C.text, ...(form.tipo === t ? { borderColor: AREA[areaPorTipo(t)].color, background: C.surface2, fontWeight: 800 } : {}) }}>{t}</button>)}
        </div>
        <FieldGroup label="Lo que cuenta el cliente"><textarea {...campo("descripcion")} style={{ ...grande, minHeight: 80 }} placeholder="Se cayó, no carga, está rajado..." /></FieldGroup>
        {form.tipo && <div style={{ marginTop: 12 }}><AvisoRepuesto info={repuesto} form={form} onCambio={v => poner({ sin_repuesto: v })} />
          <div style={grilla}>
            <FieldGroup label={`Lo repara · ${AREA[area].label}`}><select aria-label="Operario" value={form.operario_id || ""} onChange={e => poner({ operario_id: e.target.value })} style={grande}><option value="">Sin asignar</option>{ops.map(o => <option key={o.id} value={o.id}>{o.nombre} ({carga(o)} en curso)</option>)}</select></FieldGroup>
            {!turno && puede(perfil, "caja") && <FieldGroup label="Seña ($)"><div style={{ display: "flex", gap: 6 }}><NumInput aria-label="Seña" value={form.sena} onChange={v => poner({ sena: v })} style={grande} />{Number(form.sena) > 0 && <select aria-label="Medio de la seña" value={medio} onChange={e => setMedio(e.target.value)} style={grande}>{MEDIOS.map(m => <option key={m}>{m}</option>)}</select>}</div></FieldGroup>}
          </div></div>}
      </>}

      {paso === 3 && <>
        <div style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>¿Está todo bien?</div>
        <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
          {vista && <img src={vista} alt="Foto del equipo" style={{ width: 110, height: 110, objectFit: "cover", borderRadius: 10 }} />}
          <div style={{ lineHeight: 1.8 }}><div><b>{form.cliente_nombre}</b> · {[form.cliente_dni && `DNI ${form.cliente_dni}`, form.cliente_tel].filter(Boolean).join(" · ")}</div><div><b>{form.marca} {form.modelo}</b>{form.accesorios && ` · deja: ${form.accesorios}`}</div><div>{form.tipo}{form.descripcion && ` · ${form.descripcion}`}</div><div style={{ color: AREA[area].color, fontWeight: 700 }}>{AREA[area].icon} {AREA[area].label} · {ops.find(o => o.id === form.operario_id)?.nombre || "Sin asignar"}</div>{form.precio_total > 0 && <div>Valor inicial: <b>{fmtMoney(form.precio_total)}</b></div>}{form.sena > 0 && <div>Seña: <b>{fmtMoney(form.sena)}</b></div>}</div>
        </div>
        {form.condiciones && <div style={{ marginTop: 14, border: `1px solid ${C.warn}`, borderRadius: 10, padding: 14 }}>
          <b>Explicale al cliente:</b><div style={{ whiteSpace: "pre-wrap", lineHeight: 1.7, marginTop: 6 }}>{form.condiciones}</div>
          <label style={{ display: "flex", gap: 8, marginTop: 10, fontWeight: 700, cursor: "pointer" }}><input type="checkbox" checked={explicado} onChange={e => setExplicado(e.target.checked)} /> Se lo expliqué y está de acuerdo</label>
        </div>}
      </>}
    </div>
    <div style={{ display: "flex", gap: 10, marginTop: 14, alignItems: "center" }}>
      {paso > 0 && <button style={{ ...ghostButtonStyle, padding: "14px 18px" }} onClick={() => setPaso(p => p - 1)}>Atrás</button>}
      <div style={{ flex: 1, textAlign: "right", color: C.warn, fontSize: 13 }}>{(paso > 0 || nuevo) && falta}</div>
      {(paso > 0 || nuevo) && <button style={{ ...primaryButtonStyle, padding: "14px 28px", fontSize: 16, opacity: falta || guardando ? .5 : 1 }} disabled={!!falta || guardando} onClick={() => paso === 3 ? confirmar() : setPaso(p => p + 1)}>{paso === 3 ? guardando ? "Guardando..." : "Crear orden" : "Siguiente"}</button>}
    </div>
  </div>
}
