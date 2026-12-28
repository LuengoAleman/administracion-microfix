import { useState } from "react"
import { Ficha } from "../components/ayuda/Ficha.jsx"
import { Revisar } from "../components/ayuda/Revisar.jsx"
import { Empty } from "../components/common/Empty.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { BASE, buscar, CLASES, delEquipo, modera, PUESTOS, SECCIONES, seccionSugerida } from "../logic/pepe.js"
import { puestoDe } from "../logic/situaciones.js"
import { enviarConsulta } from "../services/ayudaService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"
const grande = { ...inputStyle, fontSize: 16, padding: 13 }
const FORM = { pregunta: ["🙋 ¿Qué querés saber?", "Tu pregunta, en una frase", "", "Preguntar"], solucion: ["💡 Enseñale algo a Pepe", "La situación o la tarea", "Cómo se resuelve", "Mandar a revisar"], termino: ["📖 Nueva palabra del glosario", "La palabra", "Qué quiere decir", "Mandar a revisar"] }
const ESTADO = { Pendiente: ["⏳ En revisión", "#ffb347"], Publicada: ["✓ Publicada", "#35d07f"], Descartada: ["No se publicó", "#ff8fa3"] }
// La página de Pepe: se escribe qué se busca y lleva a la pantalla o a la respuesta
export function Asistencia({ consultas, perfil, setTab, reload, toast, pedido }) {
  const [texto, setTexto] = useState(pedido?.buscar || ""), [clase, setClase] = useState("accion"), [puesto, setPuesto] = useState(puestoDe(perfil.rol)), [ocupado, setOcupado] = useState(false)
  const nuevo = (tipo, titulo = "") => ({ tipo, titulo, detalle: "", respuesta: "", seccion: titulo ? seccionSugerida(titulo) : "" })
  const [form, setForm] = useState(pedido?.preguntar ? nuevo("pregunta", pedido.preguntar) : null)
  const revisa = modera(perfil), pendientes = revisa ? consultas.filter(c => c.estado === "Pendiente") : [], mias = consultas.filter(c => c.autor === perfil.user_id && !(revisa && c.estado === "Pendiente")).slice(0, 5)
  const props = { perfil, ir: setTab, reload }, halladas = texto.trim() ? buscar(texto, consultas, puestoDe(perfil.rol)).slice(0, 10) : []
  const lista = [...delEquipo(consultas), ...BASE].filter(e => e.clase === clase && (clase !== "situacion" || !puesto || e.puesto === puesto)).sort((a, b) => clase === "termino" ? a.titulo.localeCompare(b.titulo) : 0)
  const poner = k => e => setForm(x => ({ ...x, [k]: e.target.value }))
  async function guardar(e) {
    e.preventDefault(); setOcupado(true); const { data, error } = await enviarConsulta(form); setOcupado(false)
    if (error) return toast(textoError(error), "err")
    toast(data === "Publicada" ? "Publicado: Pepe ya lo sabe" : "Enviado: te avisamos cuando lo revisen"); setForm(null); reload()
  }
  const [t, l1, l2, boton] = form ? FORM[form.tipo] : []
  return <div style={{ maxWidth: 860, margin: "0 auto" }}>
    <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 14 }}><img src="/pepe.webp" alt="" width="72" height="72" style={{ borderRadius: "50%", border: `2px solid ${C.accent}` }} /><div><h1 style={{ fontSize: 22, margin: 0 }}>Preguntale a Pepe</h1><div style={{ color: "var(--c-sub,#a3a9bf)" }}>Escribí qué estás buscando y te llevo.</div></div></div>
    <input aria-label="Qué estás buscando" type="search" value={texto} maxLength={160} onChange={e => setTexto(e.target.value)} placeholder="Agregar un proveedor" style={{ ...grande, marginBottom: 14 }} />
    {pendientes.length > 0 && !texto && <section aria-label="Para revisar"><h2 style={{ fontSize: 16 }}>🔔 Para revisar ({pendientes.length})</h2>{pendientes.map(c => <Revisar key={c.id} c={c} reload={reload} toast={toast} />)}</section>}
    {form && <form data-campos onSubmit={guardar} style={{ ...cardStyle, borderColor: C.accent, marginBottom: 18, display: "flex", flexDirection: "column", gap: 12 }}><b style={{ fontSize: 17 }}>{t}</b>
      <FieldGroup label={l1}><input aria-label={l1} autoFocus required minLength={2} maxLength={160} value={form.titulo} onChange={poner("titulo")} style={grande} /></FieldGroup>
      {l2 ? <FieldGroup label={l2}><textarea aria-label={l2} required minLength={3} maxLength={2000} value={form.respuesta} onChange={poner("respuesta")} style={{ ...grande, minHeight: 100 }} /></FieldGroup> : <FieldGroup label="Detalle (opcional)"><textarea aria-label="Detalle" maxLength={1500} value={form.detalle} onChange={poner("detalle")} style={{ ...grande, minHeight: 70 }} /></FieldGroup>}
      <FieldGroup label="¿De qué sección es? (si sabés)"><select aria-label="De qué sección" value={form.seccion} onChange={poner("seccion")} style={{ ...inputStyle, maxWidth: 240 }}><option value="">No sé</option>{Object.entries(SECCIONES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></FieldGroup>
      <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)" }}>{revisa && l2 ? "Se publica en el momento, porque vos administrás." : "Lo revisa el gerente antes de publicarlo."} No pongas datos de clientes ni claves.</div>
      <div style={{ display: "flex", gap: 8 }}><button style={primaryButtonStyle} disabled={ocupado}>{boton}</button><button type="button" style={ghostButtonStyle} onClick={() => setForm(null)}>Cancelar</button></div></form>}
    {texto.trim() ? <section aria-label="Resultados">{halladas.length ? halladas.map((e, i) => <Ficha key={e.id} e={e} {...props} abierta={i === 0} />) : <Empty icon="🔎" text="Todavía no sé eso." />}
      {!form && <button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => setForm(nuevo("pregunta", texto.trim()))}>🙋 No es lo que buscaba: preguntar</button>}</section> : <>
      {!form && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>{[["pregunta", "🙋 Hacer una pregunta"], ["solucion", "💡 Sumar una solución"], ["termino", "📖 Sumar una palabra"]].map(([k, n]) => <button key={k} style={{ ...ghostButtonStyle, color: C.text }} onClick={() => setForm(nuevo(k))}>{n}</button>)}</div>}
      {mias.length > 0 && <section><h2 style={{ fontSize: 15 }}>Lo que mandaste</h2>{mias.map(c => <div key={c.id} style={{ display: "flex", gap: 10, padding: "8px 0", borderBottom: `1px solid ${C.border}`, flexWrap: "wrap" }}><span style={{ flex: 1, minWidth: 180 }}>{c.titulo}{c.motivo && <span style={{ color: "var(--c-sub,#a3a9bf)" }}>: {c.motivo}</span>}</span><b style={{ color: ESTADO[c.estado][1], fontSize: 13 }}>{ESTADO[c.estado][0]}</b></div>)}</section>}
      <div role="group" aria-label="Qué ver" style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "18px 0 12px" }}>{Object.entries(CLASES).map(([k, [i, n]]) => <button key={k} aria-pressed={clase === k} onClick={() => setClase(k)} style={{ ...ghostButtonStyle, padding: "9px 14px", ...(clase === k ? { color: C.accent, borderColor: C.accent } : {}) }}>{i} {n}</button>)}{clase === "situacion" && <select aria-label="Puesto" value={puesto} onChange={e => setPuesto(e.target.value)} style={{ ...inputStyle, width: "auto" }}><option value="">Todos los puestos</option>{Object.entries(PUESTOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}</div>
      {lista.length ? lista.map(e => <Ficha key={e.id} e={e} {...props} />) : <Empty icon="👥" text="Todavía nadie sumó nada. Podés ser el primero." />}</>}
  </div>
}
