import { usa } from "../logic/versiones.js"
import { BotonCerrar } from "../components/common/BotonCerrar.jsx"
import { useEffect, useState } from "react"
import { SelectorTipo } from "../components/equipo/OtroTipo.jsx"
import { ListasPropias } from "../components/equipo/ListasPropias.jsx"
import { ListaPrecios } from "../components/equipo/ListaPrecios.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { NumInput } from "../components/common/NumInput.jsx"
import { MontoInput } from "../components/common/MontoInput.jsx"
import { Zonas } from "../components/turnos/Zonas.jsx"
import { TIPO_REP } from "../config/catalogs.js"
import { borrarServicio, guardarAgenda, guardarServicio, leerAgenda } from "../services/turnosService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"

const DIAS = [["1", "Lunes"], ["2", "Martes"], ["3", "Miércoles"], ["4", "Jueves"], ["5", "Viernes"], ["6", "Sábado"], ["0", "Domingo"]]
const grilla = { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", gap: 12 }

function Servicio({ s, uid, setServicios, toast, onListo }) {
  const [f, setF] = useState(s)
  const c = k => v => setF(x => ({ ...x, [k]: v?.target ? v.target.type === "checkbox" ? v.target.checked : v.target.value : v }))
  async function guardar() {
    const { data, error } = await guardarServicio({ ...f, user_id: uid, ...Object.fromEntries(["minutos_presion", "minutos_pegado", "minutos_iphone", "sena"].map(k => [k, Number(f[k]) || 0])), precio_inicial: Number(f.precio_inicial) || null })
    if (error) return toast(textoError(error), "err")
    setServicios(l => f.id ? l.map(x => x.id === data.id ? data : x) : [...l, data]); toast("Servicio guardado"); onListo()
  }
  async function borrar() { if (!confirm("¿Borrar este servicio? Los turnos y órdenes ya cargados no cambian.")) return; const { error } = await borrarServicio(f.id); if (error) return toast(textoError(error), "err"); setServicios(l => l.filter(x => x.id !== f.id)) }
  return <div data-campos style={{ borderTop: `1px solid ${C.border}`, padding: "14px 0" }}>
    <BotonCerrar onClick={onListo} /><b>{f.id ? f.nombre : "Servicio nuevo"}</b><div style={{ clear: "both" }} />
    <div style={grilla}>
      <FieldGroup label="Nombre para el cliente"><input aria-label="Nombre del servicio" value={f.nombre} onChange={c("nombre")} style={inputStyle} /></FieldGroup>
      <FieldGroup label="Tipo de reparación"><SelectorTipo aria-label="Tipo de reparación" value={f.tipo} onChange={c("tipo")} /></FieldGroup>
      <FieldGroup label="Valor inicial ($)"><MontoInput aria-label="Valor inicial" value={f.precio_inicial || 0} onChange={c("precio_inicial")} /></FieldGroup>
      <FieldGroup label="Seña ($)"><MontoInput aria-label="Seña del servicio" value={f.sena} onChange={c("sena")} /></FieldGroup>
      <FieldGroup label="Min. tapa a presión"><NumInput value={f.minutos_presion} onChange={c("minutos_presion")} /></FieldGroup>
      <FieldGroup label="Min. tapa pegada"><NumInput value={f.minutos_pegado} onChange={c("minutos_pegado")} /></FieldGroup>
      <FieldGroup label="Min. iPhone"><NumInput value={f.minutos_iphone} onChange={c("minutos_iphone")} /></FieldGroup>
    </div>
    <div style={{ margin: "12px 0" }}><FieldGroup label="Condiciones, en palabras simples"><textarea aria-label="Condiciones" value={f.condiciones || ""} onChange={c("condiciones")} style={{ ...inputStyle, minHeight: 110, lineHeight: 1.6 }} /></FieldGroup></div>
    <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}><label><input type="checkbox" checked={f.reservable} onChange={c("reservable")} /> Se reserva por turno</label><label><input type="checkbox" checked={f.activo} onChange={c("activo")} /> Activo</label>
      <button data-principal style={{ ...primaryButtonStyle, marginLeft: "auto" }} onClick={guardar}>Guardar</button><button style={ghostButtonStyle} onClick={onListo}>Cerrar</button>{f.id && <button style={dangerButtonStyle} onClick={borrar}>Borrar</button>}</div>
  </div>
}

// Solo el gerente. La base también lo controla.
export function Configuracion({ perfil, precios, setPrecios, reload, servicios, setServicios, uid, toast }) {
  const [abierto, setAbierto] = useState(null)
  const [a, setA] = useState(null)
  useEffect(() => { leerAgenda().then(({ data, error }) => { if (error) toast(textoError(error), "err"); setA(data || { puestos: 1, horario: {}, anticipacion_horas: 3, dias: 14, dias_cerrados: [], solo_registrados: true, minutos_espera: 60 }) }) }, [])
  const poner = k => e => setA(x => ({ ...x, [k]: e?.target ? e.target.type === "checkbox" ? e.target.checked : e.target.value : e }))
  const guardia = (i, k, v) => setA(x => ({ ...x, guardias: x.guardias.map((g, j) => j === i ? { ...g, [k]: v } : g), guardia_telefono: k === "telefono" && x.guardia_telefono === x.guardias[i].telefono && v ? v : x.guardia_telefono }))
  const tramo = (d, i, j, v) => setA(x => { const h = (x.horario[d] || []).map(t => [...t]); h[i][j] = v; return { ...x, horario: { ...x.horario, [d]: h } } })
  async function guardar() {
    if ([...Object.values(a.horario).flat(), ...(a.franjas_envio || [])].some(([x, y]) => !x || !y || x >= y)) return toast("Revisá los horarios: la hora de cierre va después de la de apertura", "err")
    if ((a.guardias || []).some(g => !g.nombre.trim() || g.telefono.replace(/\D/g, "").length < 10)) return toast("Completá nombre y teléfono de cada guardia", "err")
    if (a.guardia_activa && !(a.guardias || []).some(g => g.telefono === a.guardia_telefono)) return toast("Marcá quién está de turno", "err")
    const { data, error } = await guardarAgenda({ ...a, user_id: uid, alias_pago: undefined, titular: undefined, garantia_dias: Number(a.garantia_dias) || null, ...Object.fromEntries(["puestos", "anticipacion_horas", "dias", "minutos_espera", "retiro_km", "cupo_envios", "guardia_precio", "guardia_salida", "gremio_descuento", "sena_pct", "express_pct", "express_minimo", "express_sena_pct", "express_cupo"].map(k => [k, Number(a[k]) || 0])) })
    if (error) return toast(textoError(error), "err"); setA(data); toast("Turnos guardados")
  }
  return <div style={{ maxWidth: 1000, margin: "0 auto" }}>
    <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 16 }}>⚙️ Precios y turnos</div>
    <div style={{ ...cardStyle, marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 10 }}><b style={{ flex: 1 }}>Servicios, señas y condiciones</b><button style={ghostButtonStyle} onClick={() => setAbierto("nuevo")}>+ Servicio</button></div>
      {abierto === "nuevo" && <Servicio s={{ nombre: "", tipo: TIPO_REP[0], minutos_presion: 30, minutos_pegado: 60, minutos_iphone: 60, sena: 0, precio_inicial: null, condiciones: "", reservable: true, activo: true, orden: servicios.length + 1 }} {...{ uid, setServicios, toast }} onListo={() => setAbierto(null)} />}
      {servicios.map(s => abierto === s.id ? <Servicio key={s.id} s={s} {...{ uid, setServicios, toast }} onListo={() => setAbierto(null)} />
        : <button key={s.id} onClick={() => setAbierto(s.id)} style={{ display: "flex", width: "100%", gap: 10, background: "none", border: "none", borderTop: `1px solid ${C.border}`, color: C.text, padding: "12px 0", cursor: "pointer", fontFamily: "inherit", fontSize: 14, textAlign: "left" }}><b style={{ flex: 1 }}>{s.nombre}{!s.activo && " (pausado)"}</b><span style={{ color: "var(--c-sub,#a3a9bf)" }}>{s.minutos_presion}/{s.minutos_pegado}/{s.minutos_iphone} min · seña {s.sena > 0 ? `$${Number(s.sena).toLocaleString("es-AR")}` : "sin cargar"} ✏️</span></button>)}
    </div>
    <ListasPropias />
    <ListaPrecios {...{ precios, setPrecios, reload, uid, toast }} />
    {a && <div style={{ ...cardStyle, marginBottom: 20 }}>
      <b>Agenda</b>
      <div style={{ margin: "12px 0" }}>{DIAS.map(([d, n]) => <div key={d} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", padding: "5px 0" }}><span style={{ width: 80 }}>{n}</span>
        {(a.horario[d] || []).map((t, i) => <span key={i} style={{ display: "flex", gap: 4, alignItems: "center" }}><input type="time" aria-label={`${n} abre`} value={t[0]} onChange={e => tramo(d, i, 0, e.target.value)} style={{ ...inputStyle, width: 110 }} />a<input type="time" aria-label={`${n} cierra`} value={t[1]} onChange={e => tramo(d, i, 1, e.target.value)} style={{ ...inputStyle, width: 110 }} /><button aria-label="Quitar tramo" style={{ ...dangerButtonStyle, padding: "5px 9px" }} onClick={() => setA(x => ({ ...x, horario: { ...x.horario, [d]: x.horario[d].filter((_, j) => j !== i) } }))}>✕</button></span>)}
        <button style={{ ...ghostButtonStyle, padding: "5px 10px", fontSize: 12 }} onClick={() => setA(x => ({ ...x, horario: { ...x.horario, [d]: [...(x.horario[d] || []), ["10:00", "18:00"]] } }))}>{a.horario[d]?.length ? "+ tramo" : "Cerrado · abrir"}</button></div>)}</div>
      <div style={grilla}>
        <FieldGroup label="Turnos a la vez"><NumInput value={a.puestos} onChange={poner("puestos")} /></FieldGroup><FieldGroup label="Anticipación (horas)"><NumInput value={a.anticipacion_horas} onChange={poner("anticipacion_horas")} /></FieldGroup>
        <FieldGroup label="Días hacia adelante"><NumInput value={a.dias} onChange={poner("dias")} /></FieldGroup><FieldGroup label="Minutos para pagar la seña"><NumInput value={a.minutos_espera} onChange={poner("minutos_espera")} /></FieldGroup>
        <FieldGroup label="Retiro sin costo hasta (km)"><input type="number" min="0" max="100" step="0.5" aria-label="Retiro sin costo hasta" title="Con 0 no se ofrece el retiro a domicilio" value={a.retiro_km ?? 3} onChange={poner("retiro_km")} style={inputStyle} /></FieldGroup>
        {(a.franjas_envio || []).map((f, i) => <FieldGroup key={i} label={`Retiros y entregas ${i + 1}`}><div style={{ display: "flex", gap: 4 }}>{[0, 1].map(j => <input key={j} type="time" aria-label={`Franja ${i + 1} ${j ? "hasta" : "desde"}`} value={f[j]} onChange={e => setA(x => ({ ...x, franjas_envio: x.franjas_envio.map((y, k) => k === i ? y.map((z, l) => l === j ? e.target.value : z) : y) }))} style={{ ...inputStyle, minWidth: 0, padding: "9px 6px" }} />)}</div></FieldGroup>)}
        <FieldGroup label="Envíos por franja"><NumInput value={a.cupo_envios ?? 4} onChange={poner("cupo_envios")} /></FieldGroup>
        <FieldGroup label="Garantía (días)"><input type="number" min="1" max="730" aria-label="Días de garantía" value={a.garantia_dias || ""} onChange={poner("garantia_dias")} style={inputStyle} placeholder="Ej: 90" /></FieldGroup>
        
      </div>
      <div style={{ margin: "12px 0" }}><FieldGroup label="Modelos con tapa a presión, separados por coma"><textarea aria-label="Modelos a presión" value={a.modelos_presion || ""} onChange={poner("modelos_presion")} style={{ ...inputStyle, minHeight: 60 }} placeholder="Los que no estén acá se toman como tapa pegada" /></FieldGroup></div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>Días cerrados: {(a.dias_cerrados || []).map(d => <button key={d} style={{ ...ghostButtonStyle, padding: "5px 10px" }} onClick={() => setA(x => ({ ...x, dias_cerrados: x.dias_cerrados.filter(y => y !== d) }))}>{d.split("-").reverse().join("/")} ✕</button>)}<input type="date" aria-label="Agregar día cerrado" value="" onChange={e => e.target.value && setA(x => ({ ...x, dias_cerrados: [...new Set([...(x.dias_cerrados || []), e.target.value])].sort() }))} style={{ ...inputStyle, width: 150 }} /></div>
      <label style={{ display: "block", marginBottom: 12 }}><input type="checkbox" checked={a.solo_registrados} onChange={poner("solo_registrados")} /> Solo pueden reservar clientes ya registrados</label>
      <button style={primaryButtonStyle} onClick={guardar}>Guardar turnos</button>
    </div>}
    {a && <div style={{ ...cardStyle, marginBottom: 20, borderColor: a.express_activo ? "#ffb347" : C.border }}><b>⚡ Servicio express y señas</b>
      <label style={{ display: "block", margin: "12px 0" }}><input type="checkbox" checked={!!a.express_activo} onChange={poner("express_activo")} /> Ofrecer express al sacar turno</label>
      <div style={grilla}>{[["express_pct", "Recargo express (%)"], ["express_minimo", "Recargo mínimo ($)"], ["express_sena_pct", "Seña express (%)"], ["express_cupo", "Lugares express por día"], ["sena_pct", "Seña turno normal (%)"]].map(([k, t]) => <FieldGroup key={k} label={t}><NumInput aria-label={t} value={a[k] ?? 0} onChange={poner(k)} /></FieldGroup>)}<FieldGroup label="Envío sin cargo medido desde"><input aria-label="Punto de referencia" maxLength={80} value={a.envio_desde || ""} onChange={poner("envio_desde")} style={inputStyle} placeholder="la estación Ezpeleta" /></FieldGroup></div>
      <p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>El recargo se muestra en pesos, redondeado a mil. Si el modelo no tiene precio cargado, se usa el mínimo. Con seña normal en 0 vale la seña fija de cada servicio.</p>
      <button style={primaryButtonStyle} onClick={guardar}>Guardar express</button></div>}
    {a && <div style={{ ...cardStyle, marginBottom: 20, borderColor: a.guardia_activa ? "var(--c-accent2,#ff6b35)" : C.border }}>
      <b>🚨 Guardia 24 horas para equipos mojados</b>
      <label style={{ display: "block", margin: "12px 0" }}><input type="checkbox" checked={!!a.guardia_activa} onChange={poner("guardia_activa")} /> <b>Guardia disponible.</b> Apagala cuando no haya nadie para atender: nadie va a poder pagarla.</label>
      <div style={grilla}><FieldGroup label="Costo fijo ($)"><MontoInput aria-label="Costo de la guardia" value={a.guardia_precio ?? 199000} onChange={poner("guardia_precio")} /></FieldGroup><FieldGroup label="Minutos para organizar la salida"><NumInput aria-label="Minutos de salida" value={a.guardia_salida ?? 20} onChange={poner("guardia_salida")} /></FieldGroup><FieldGroup label="Plazo del informe"><input aria-label="Plazo del informe" value={a.guardia_demora || ""} onChange={poner("guardia_demora")} style={inputStyle} /></FieldGroup></div>
      <div style={{ margin: "14px 0" }}><b style={{ fontSize: 14 }}>Técnicos que hacen guardia</b><div style={{ fontSize: 12, color: C.muted }}>El cliente ve, recién al pagar, el número de quien esté de turno. El turno también se cambia desde Turnos.</div>
        {(a.guardias || []).map((g, i) => <div key={i} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
          <label style={{ fontSize: 13 }}><input type="radio" name="deturno" checked={!!g.telefono && a.guardia_telefono === g.telefono} onChange={() => poner("guardia_telefono")(g.telefono)} /> De turno</label>
          <input aria-label={`Guardia ${i + 1} nombre`} value={g.nombre} placeholder="Nombre" onChange={e => guardia(i, "nombre", e.target.value)} style={{ ...inputStyle, flex: 1, minWidth: 130 }} /><input aria-label={`Guardia ${i + 1} teléfono`} type="tel" value={g.telefono} placeholder="Teléfono" onChange={e => guardia(i, "telefono", e.target.value)} style={{ ...inputStyle, flex: 1, minWidth: 130 }} />
          <button style={ghostButtonStyle} aria-label={`Quitar guardia ${i + 1}`} onClick={() => poner("guardias")(a.guardias.filter((_, j) => j !== i))}>✕</button></div>)}
        <button style={{ ...ghostButtonStyle, marginTop: 8 }} onClick={() => poner("guardias")([...(a.guardias || []), { nombre: "", telefono: "" }])}>+ Agregar técnico</button></div>
      <Zonas toast={toast} salida={a.guardia_salida ?? 20} />
      <p style={{ fontSize: 12, color: C.muted }}>El costo y los tiempos también están escritos en la página para buscadores (/celular-mojado/). Si los cambiás, pedí que se actualice.</p>
      <FieldGroup label="Condiciones que acepta el cliente"><textarea aria-label="Condiciones de la guardia" value={a.guardia_condiciones || ""} onChange={poner("guardia_condiciones")} style={{ ...inputStyle, minHeight: 130, lineHeight: 1.6 }} /></FieldGroup>
      <label style={{ display: "block", margin: "14px 0" }}><input type="checkbox" checked={!!a.mp_activo} onChange={poner("mp_activo")} /> Cobrar con tarjeta de débito o crédito, por Mercado Pago (primero hay que conectar la cuenta)</label>
      <button style={primaryButtonStyle} onClick={guardar}>Guardar guardia</button>
    </div>}
    {a && usa(perfil, "gremio") && <div style={{ ...cardStyle, marginBottom: 20 }}><b>🤝 Precio para el gremio</b><div style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap", marginTop: 10 }}><FieldGroup label="Descuento sobre la lista (%)"><NumInput aria-label="Descuento gremio" value={a.gremio_descuento ?? 0} onChange={poner("gremio_descuento")} /></FieldGroup><button style={primaryButtonStyle} onClick={guardar}>Guardar</button></div><p style={{ fontSize: 13, color: C.muted, marginBottom: 0 }}>Se aplica solo al ingresar un equipo o confirmar un turno de un cliente marcado como gremio. Las órdenes ya cargadas no cambian.</p></div>}
  </div>
}
