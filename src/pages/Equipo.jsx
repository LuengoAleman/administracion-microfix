import { BotonCerrar } from "../components/common/BotonCerrar.jsx"
import { useEffect, useState } from "react"
import { Empty } from "../components/common/Empty.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { estadoTexto } from "../config/catalogs.js"
import { PERMISOS, permisosDe, ROLES } from "../logic/acceso.js"
import { avance, ladosDe, LADO, NIVELES } from "../logic/guia.js"
import { guiaEquipo } from "../services/guiaService.js"
import { invitar, listarEquipo, listarMovimientos, updateMiembro } from "../services/equipoService.js"
import { C, cardStyle, dangerButtonStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"

const NUEVO = { nombre: "", email: "", rol: "tecnico", operario_id: "" }
const TABLAS = { reparaciones: "Reparación", clientes: "Cliente", operarios: "Operario", stock: "Stock", gastos: "Gasto", compras: "Compra", precios: "Precio", registros: "Registro web", arrepentimientos: "Arrepentimiento", equipo: "Usuario", turnos: "Turno", servicios: "Servicio", entregas: "Repuesto", cobros: "Caja", viajes: "Traslado", cierres: "Cierre de caja" }
const OCULTOS = ["area_desde", "user_id", "creado_por", "cliente_id", "id"]
function resumen(m, reps) {
  const d = m.detalle || {}
  const val = k => Array.isArray(d[k]) ? d[k][1] : d[k]
  const nombre = (m.tabla === "reparaciones" && reps.find(r => r.id === m.registro_id)?.nro_orden) || val("nro_orden") || val("nombre") || val("concepto") || val("repuesto") || val("quien") || val("equipo") || val("descripcion") || ""
  if (m.accion !== "Cambio") return nombre
  const cambios = Object.entries(d).filter(([k]) => !OCULTOS.includes(k)).slice(0, 4).map(([k, [a, b]]) => `${k.replace(/_/g, " ")}: ${(k === "estado" && m.tabla === "reparaciones" ? estadoTexto(a) : a) ?? "vacío"} → ${(k === "estado" && m.tabla === "reparaciones" ? estadoTexto(b) : b) ?? "vacío"}`)
  return [nombre, cambios.join(" · ")].filter(Boolean).join(" — ")
}

export function Equipo({ ops, reps, toast, foco }) {
  const [gente, setGente] = useState([])
  const [movs, setMovs] = useState([])
  const [hechos, setHechos] = useState({})
  const [form, setForm] = useState(foco === "nuevo" ? NUEVO : null)
  const [ocupado, setOcupado] = useState(false)
  async function cargar() {
    const [e, m] = await Promise.all([listarEquipo(), listarMovimientos()])
    if (e.error || m.error) toast(textoError(e.error || m.error), "err")
    setGente(e.data || []); setMovs(m.data || [])
  }
  useEffect(() => { cargar(); guiaEquipo().then(({ data }) => setHechos(Object.fromEntries((data || []).map(x => [x.id, x.hechos])))) }, [])
  async function sumar(e) {
    e.preventDefault(); setOcupado(true)
    const { data, error } = await invitar(form)
    setOcupado(false)
    if (error) return toast(error.message, "err")
    toast(data.mensaje); setForm(null); cargar()
  }
  async function cambiar(p, cambios) {
    setOcupado(true)
    const { data, error } = await updateMiembro(p.id, cambios)
    setOcupado(false)
    if (error) return toast(textoError(error), "err")
    setGente(gs => gs.map(g => g.id === p.id ? data : g)); toast("Guardado")
  }
  const poner = k => e => setForm(f => ({ ...f, [k]: e.target.value }))
  const opciones = <><option value="">Sin vincular</option>{ops.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</>
  const roles = Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)
  return <div>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8, flexWrap: "wrap" }}>
      <div style={{ flex: 1 }}><div style={{ fontSize: 20, fontWeight: 800 }}>🛡️ Usuarios</div><div style={{ fontSize: 12, color: C.muted }}>{gente.filter(g => g.activo).length} con acceso</div></div>
      <button style={primaryButtonStyle} onClick={() => setForm(NUEVO)}>+ Invitar persona</button>
    </div>
    <p style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", margin: "0 0 16px", lineHeight: 1.6 }}>El rol trae permisos de base y podés darle o sacarle poderes a cada persona. Usuarios, precios y configuración de turnos son siempre solo del gerente.</p>
    {form && <form onSubmit={sumar} style={{ ...cardStyle, borderColor: C.accent, marginBottom: 16 }}>
      <BotonCerrar onClick={() => setForm(null)} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 12, marginBottom: 12 }}>
        <FieldGroup label="Nombre"><input aria-label="Nombre" value={form.nombre} onChange={poner("nombre")} style={inputStyle} required /></FieldGroup>
        <FieldGroup label="Correo real"><input aria-label="Correo real" type="email" value={form.email} onChange={poner("email")} style={inputStyle} required /></FieldGroup>
        <FieldGroup label="Rol"><select aria-label="Rol" value={form.rol} onChange={poner("rol")} style={inputStyle}>{roles}</select></FieldGroup>
        <FieldGroup label="Es el operario"><select aria-label="Es el operario" value={form.operario_id} onChange={poner("operario_id")} style={inputStyle}>{opciones}</select></FieldGroup>
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}><button type="button" style={ghostButtonStyle} onClick={() => setForm(null)}>Cancelar</button><button style={primaryButtonStyle} disabled={ocupado}>{ocupado ? "Enviando..." : "Enviar invitación"}</button></div>
    </form>}
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
      {gente.map(p => {
        const principal = p.user_id === p.dueno_id
        return <div key={p.id} style={{ ...cardStyle, padding: 14, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", opacity: p.activo ? 1 : .55 }}>
          <div style={{ flex: 1, minWidth: 200 }}><div style={{ fontWeight: 700 }}>{p.nombre || p.email}{!p.activo && " · sin acceso"}</div><div style={{ fontSize: 12, color: C.muted }}>{p.email}</div></div>
          <select aria-label={`Rol de ${p.email}`} disabled={principal} value={p.rol} onChange={e => cambiar(p, { rol: e.target.value, permisos: null })} style={{ ...inputStyle, width: 150 }}>{roles}</select>
          <select aria-label={`Operario de ${p.email}`} value={p.operario_id || ""} onChange={e => cambiar(p, { operario_id: e.target.value || null })} style={{ ...inputStyle, width: 170 }}>{opciones}</select>
          {principal ? <span style={{ fontSize: 12, color: C.accent, width: 110, textAlign: "center" }}>Principal</span>
            : <button style={{ ...(p.activo ? dangerButtonStyle : ghostButtonStyle), width: 110 }} onClick={() => (!p.activo || confirm(`¿Quitarle el acceso a ${p.nombre || p.email}? Se corta en el momento.`)) && cambiar(p, { activo: !p.activo })}>{p.activo ? "Dar de baja" : "Reactivar"}</button>}
          {p.activo && hechos[p.id] && ladosDe(p).length > 0 && <div style={{ width: "100%", fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>🎓 {!p.nivel_admin && !p.nivel_tecnico ? "Todavía no respondió las preguntas de inicio" : ladosDe(p).map(l => { const a = avance(p, { tecnico: p.nivel_tecnico, admin: p.nivel_admin, hechos: hechos[p.id] }, l); return `${LADO[l]}: ${NIVELES[a.nivel][0]}${a.siguiente ? ` (para acompañar: ${a.siguiente.titulo.toLowerCase()})` : ""}` }).join(" · ")}</div>}
          {p.rol !== "gerente" && p.activo && <details style={{ width: "100%" }}><summary style={{ cursor: "pointer", fontSize: 13, color: C.accent }}>Permisos ({permisosDe(p).length} de {Object.keys(PERMISOS).length}){p.permisos && " · a medida"}</summary>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(230px,1fr))", gap: 8, marginTop: 10 }}>{Object.entries(PERMISOS).map(([k, [nombre, detalle]]) => { const tiene = permisosDe(p).includes(k); return <label key={k} style={{ display: "flex", gap: 8, border: `1px solid ${tiene ? C.accent : C.border}`, borderRadius: 8, padding: 10, cursor: "pointer" }}><input type="checkbox" aria-label={`${nombre} para ${p.email}`} checked={tiene} disabled={ocupado} onChange={() => cambiar(p, { permisos: tiene ? permisosDe(p).filter(x => x !== k) : [...permisosDe(p), k] })} /><span><b style={{ fontSize: 13 }}>{nombre}</b><span style={{ display: "block", fontSize: 11, color: "var(--c-sub,#a3a9bf)" }}>{detalle}</span></span></label> })}</div>
            {p.permisos && <button style={{ ...ghostButtonStyle, marginTop: 8, padding: "6px 12px", fontSize: 12 }} onClick={() => cambiar(p, { permisos: null })}>Volver a los permisos del rol</button>}
          </details>}
        </div>
      })}
    </div>
    <div style={cardStyle}>
      <div style={{ fontWeight: 800, marginBottom: 10 }}>Últimos movimientos</div>
      {movs.length === 0 && <Empty icon="📋" text="Todavía no hay movimientos" />}
      <div style={{ maxHeight: 420, overflowY: "auto" }}>{movs.map(m => <div key={m.id} style={{ padding: "8px 0", borderBottom: `1px solid ${C.border}`, fontSize: 12, display: "flex", gap: 10 }}>
        <span style={{ color: C.muted, flexShrink: 0, width: 130 }}>{new Date(m.momento).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</span>
        <span style={{ minWidth: 0, overflowWrap: "anywhere" }}><b>{m.quien}</b> · <span style={{ color: m.accion === "Baja" ? "#ff8fa3" : C.accent }}>{m.accion}</span> {TABLAS[m.tabla]} · {resumen(m, reps)}</span>
      </div>)}</div>
    </div>
  </div>
}
