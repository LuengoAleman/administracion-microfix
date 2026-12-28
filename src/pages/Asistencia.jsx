import { useState } from "react"
import { Solucion } from "../components/ayuda/Solucion.jsx"
import { Empty } from "../components/common/Empty.jsx"
import { FieldGroup } from "../components/common/FieldGroup.jsx"
import { buscarAyuda, delEquipo, PUESTOS, puestoDe, SITUACIONES } from "../logic/situaciones.js"
import { crearConsulta } from "../services/ayudaService.js"
import { C, cardStyle, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../styles/theme.js"
import { textoError } from "../utils/errores.js"
const grande = { ...inputStyle, fontSize: 15, padding: 12 }
// Preguntas frecuentes por puesto y registro de consultas y soluciones del equipo
export function Asistencia({ consultas, perfil, setTab, reload, toast, pedido }) {
  const [texto, setTexto] = useState(""), [puesto, setPuesto] = useState(puestoDe(perfil.rol)), [form, setForm] = useState(pedido ? { modo: "pregunta", titulo: pedido, detalle: "", solucion: "" } : null), [ocupado, setOcupado] = useState(false)
  const equipo = delEquipo(consultas), del = l => puesto ? l.filter(s => s.puesto === puesto) : l, base = texto.trim() ? null : del(SITUACIONES)
  const halladas = texto.trim() ? buscarAyuda(texto, [...equipo, ...SITUACIONES], puesto).slice(0, 12) : [], props = { perfil, ir: setTab, reload, toast }
  const abiertas = equipo.filter(s => !s.respuestas.length), resueltas = del(equipo.filter(s => s.respuestas.length))
  const solucion = form?.modo === "solucion"
  async function guardar(e) {
    e.preventDefault(); if (form.titulo.trim().length < 5) return toast("Contá la situación en una frase", "err"); if (solucion && form.solucion.trim().length < 3) return toast("Falta cómo se resuelve", "err")
    setOcupado(true); const { error } = await crearConsulta(form.titulo, form.detalle, solucion ? form.solucion : null); setOcupado(false)
    if (error) return toast(textoError(error), "err")
    toast(solucion ? "Gracias: ya la ven todos" : "Preguntado: te avisamos cuando respondan"); setForm(null); reload()
  }
  const abrir = modo => setForm({ modo, titulo: texto.trim(), detalle: "", solucion: "" })
  return <div style={{ maxWidth: 860, margin: "0 auto" }}>
    <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 16 }}><img src="/ayudante.webp" alt="" width="64" height="64" style={{ borderRadius: "50%", border: `2px solid ${C.accent}` }} /><div><div style={{ fontSize: 20, fontWeight: 800 }}>Ayuda del taller</div><div style={{ color: "#a3a9bf" }}>Lo que ya le pasó a otro, con la solución.</div></div></div>
    <input aria-label="Buscar en la ayuda" value={texto} maxLength={160} onChange={e => setTexto(e.target.value)} placeholder="¿Qué te pasa? Ej: me demoro mucho" style={{ ...grande, marginBottom: 10 }} />
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}><button style={primaryButtonStyle} onClick={() => abrir("pregunta")}>🙋 Preguntarle al equipo</button><button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => abrir("solucion")}>💡 Subir una solución</button></div>
    {form && <form data-campos onSubmit={guardar} style={{ ...cardStyle, borderColor: C.accent, marginBottom: 18, display: "flex", flexDirection: "column", gap: 12 }}><b style={{ fontSize: 16 }}>{solucion ? "💡 Contá cómo lo resolviste" : "🙋 ¿Qué necesitás resolver?"}</b>
      <FieldGroup label="La situación, en una frase"><input aria-label="Situación" autoFocus required minLength={5} maxLength={160} value={form.titulo} onChange={e => setForm({ ...form, titulo: e.target.value })} placeholder="Tengo mi mesa desordenada" style={grande} /></FieldGroup>
      {solucion ? <FieldGroup label="Cómo se resuelve"><textarea aria-label="Cómo se resuelve" maxLength={2000} value={form.solucion} onChange={e => setForm({ ...form, solucion: e.target.value })} style={{ ...grande, minHeight: 110 }} /></FieldGroup> : <FieldGroup label="Detalle (opcional)"><textarea aria-label="Detalle de la consulta" maxLength={1500} value={form.detalle} onChange={e => setForm({ ...form, detalle: e.target.value })} style={{ ...grande, minHeight: 80 }} /></FieldGroup>}
      <div style={{ fontSize: 13, color: "#a3a9bf" }}>Lo lee todo el equipo. No pongas datos de clientes ni claves.</div>
      <div style={{ display: "flex", gap: 8 }}><button style={primaryButtonStyle} disabled={ocupado}>{solucion ? "Subir solución" : "Preguntar"}</button><button type="button" style={ghostButtonStyle} onClick={() => setForm(null)}>Cancelar</button></div></form>}
    {texto.trim() ? <section aria-label="Resultados">{halladas.length ? halladas.map((s, i) => <Solucion key={s.id} s={s} {...props} abierta={i === 0} />) : <Empty icon="🔎" text="Todavía no hay una respuesta para eso. Preguntale al equipo." />}</section> : <>
      {abiertas.length > 0 && <section><h2 style={{ fontSize: 15 }}>🙋 Esperan respuesta ({abiertas.length})</h2>{abiertas.map(s => <Solucion key={s.id} s={s} {...props} />)}</section>}
      <div role="group" aria-label="Puesto" style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "18px 0 4px" }}>{[["", "Todos"], ...Object.entries(PUESTOS)].map(([k, t]) => <button key={k} aria-pressed={puesto === k} onClick={() => setPuesto(k)} style={{ ...ghostButtonStyle, padding: "8px 13px", ...(puesto === k ? { color: C.accent, borderColor: C.accent } : {}) }}>{t}</button>)}</div>
      {resueltas.length > 0 && <section><h2 style={{ fontSize: 15 }}>👥 Resuelto por el equipo ({resueltas.length})</h2>{resueltas.map(s => <Solucion key={s.id} s={s} {...props} />)}</section>}
      <section><h2 style={{ fontSize: 15 }}>📚 Situaciones comunes ({base.length})</h2>{base.map(s => <Solucion key={s.id} s={s} {...props} />)}</section></>}
  </div>
}
