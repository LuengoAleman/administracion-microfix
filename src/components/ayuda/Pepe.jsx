import { useEffect, useRef, useState } from "react"
import { BASE, buscar } from "../../logic/pepe.js"
import { puestoDe } from "../../logic/situaciones.js"
import { preguntarAsistente } from "../../services/trabajoService.js"
import { C, ghostButtonStyle, inputStyle, primaryButtonStyle } from "../../styles/theme.js"
import { Ficha } from "./Ficha.jsx"
import { ALTO_BARRA, esCelular } from "../../hooks/useCelular.js"
const CLAVE = "taller-pepe", LADO = 62, CHICO = 30, MARGEN = 10
const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {} } catch { return {} } }
const anotar = v => { try { localStorage.setItem(CLAVE, JSON.stringify(v)) } catch { /* vale hasta cerrar */ } }
// En el teléfono no tapa la barra de abajo
const pie = () => esCelular() ? ALTO_BARRA : 0
// El lugar se guarda en proporción, así sirve igual en el celular y en la compu
const enPantalla = (p, l) => ({ left: Math.round(MARGEN + p.x * Math.max(0, window.innerWidth - l - MARGEN * 2)), top: Math.round(60 + p.y * Math.max(0, window.innerHeight - l - 60 - MARGEN - pie())) })
const proporcion = (left, top, l) => { const e = (v, t) => Math.min(1, Math.max(0, t > 0 ? v / t : 0)); return { x: e(left - MARGEN, window.innerWidth - l - MARGEN * 2), y: e(top - 60, window.innerHeight - l - 60 - MARGEN - pie()) } }

// Personaje flotante: se arrastra a donde no moleste, se achica y abre la ayuda
export function Pepe({ consultas, perfil, ir, abrirAyuda, reload }) {
  const [g, setG] = useState(() => ({ x: 1, y: 1, chico: false, ...leer() })), [abierto, setAbierto] = useState(false), [texto, setTexto] = useState(""), [buscado, setBuscado] = useState(""), [ia, setIa] = useState({}), [, medir] = useState(0)
  const arrastre = useRef(null), boton = useRef(null), l = g.chico ? CHICO : LADO, pos = enPantalla(g, l), puesto = puestoDe(perfil.rol)
  useEffect(() => { const f = () => medir(n => n + 1); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f) }, [])
  useEffect(() => { if (!abierto) return; const f = e => { if (e.key === "Escape") { setAbierto(false); boton.current?.focus() } }; window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f) }, [abierto])
  const guardar = c => setG(x => { const n = { ...x, ...c }; anotar(n); return n })
  const bajar = e => { if (e.button) return; arrastre.current = { x: e.clientX, y: e.clientY, ...pos, movido: false }; e.currentTarget.setPointerCapture(e.pointerId) }
  const mover = e => { const a = arrastre.current; if (!a) return; const dx = e.clientX - a.x, dy = e.clientY - a.y; if (!a.movido && Math.hypot(dx, dy) < 6) return; a.movido = true; setAbierto(false); setG(x => ({ ...x, ...proporcion(a.left + dx, a.top + dy, l) })) }
  const soltar = () => { if (arrastre.current?.movido) setG(x => { anotar(x); return x }); else arrastre.current = null }
  const tocar = () => { if (arrastre.current?.movido) { arrastre.current = null; return } arrastre.current = null; if (g.chico) guardar({ chico: false }); setAbierto(a => !a) }
  const flechas = e => { const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key]; if (d) { e.preventDefault(); guardar(proporcion(pos.left + d[0], pos.top + d[1], l)) } }
  const halladas = buscado ? buscar(buscado, consultas, puesto).slice(0, 3) : [], comunes = BASE.filter(s => s.puesto === puesto).slice(0, 3)
  async function preguntarIa() {
    setIa({ estado: "Pensando..." }); const { data, error } = await preguntarAsistente({ pregunta: buscado })
    setIa(error ? { estado: error === "sin_clave" ? "La inteligencia artificial todavía no está conectada. Mandá la pregunta y te responden." : error } : { texto: data.texto })
  }
  const ancho = Math.min(350, window.innerWidth - 20), abajo = pos.top > window.innerHeight / 2
  const irA = (t, foco) => { setAbierto(false); ir(t, foco) }
  return <>
    <button ref={boton} aria-label={abierto ? "Cerrar a Pepe" : "Preguntarle a Pepe. Con las flechas se mueve"} aria-expanded={abierto} title="Tocame para preguntar. Arrastrame para moverme" onPointerDown={bajar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={() => { arrastre.current = null }} onClick={tocar} onKeyDown={flechas}
      style={{ position: "fixed", ...pos, width: l, height: l, borderRadius: "50%", border: `2px solid ${C.accent}`, padding: 0, background: C.surface, cursor: "grab", touchAction: "none", zIndex: 150, boxShadow: "0 6px 18px rgba(0,0,0,.45)", overflow: "hidden" }}><img src="/pepe.webp" alt="" draggable="false" style={{ width: "100%", height: "100%", display: "block", pointerEvents: "none" }} /></button>
    {abierto && <section role="dialog" aria-label="Pepe" style={{ position: "fixed", zIndex: 151, width: ancho, left: Math.min(Math.max(10, pos.left + l - ancho), window.innerWidth - ancho - 10), ...(abajo ? { bottom: window.innerHeight - pos.top + 8, maxHeight: pos.top - 68 } : { top: pos.top + l + 8, maxHeight: window.innerHeight - pos.top - l - 18 }), overflowY: "auto", background: C.surface, border: `1px solid ${C.accent}`, borderRadius: 14, padding: 14, boxShadow: "0 12px 40px rgba(0,0,0,.5)" }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}><b style={{ flex: 1, fontSize: 16 }}>Hola, soy Pepe. ¿Qué buscás?</b><button style={{ ...ghostButtonStyle, padding: "5px 10px", fontSize: 12 }} onClick={() => { guardar({ chico: true }); setAbierto(false) }}>Achicarme</button><button aria-label="Cerrar" style={{ ...ghostButtonStyle, padding: "5px 10px", color: C.text }} onClick={() => setAbierto(false)}>✕</button></div>
      <form onSubmit={e => { e.preventDefault(); if (texto.trim().length > 2) { setBuscado(texto.trim()); setIa({}) } }} style={{ display: "flex", gap: 6, marginBottom: 10 }}><input aria-label="Qué buscás" autoFocus value={texto} maxLength={160} onChange={e => setTexto(e.target.value)} placeholder="Agregar un proveedor" style={{ ...inputStyle, fontSize: 16 }} /><button style={primaryButtonStyle}>Buscar</button></form>
      {buscado ? <div role="status" style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginBottom: 8 }}>{halladas.length ? `Sobre «${buscado}»:` : `Todavía no tengo una respuesta para «${buscado}».`}</div> : <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginBottom: 8 }}>Lo que más pasa en tu puesto:</div>}
      {(buscado ? halladas : comunes).map((s, i) => <Ficha key={buscado + s.id} e={s} perfil={perfil} ir={irA} reload={reload} corta abierta={!!buscado && i === 0} />)}
      {ia.texto && <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.6, borderLeft: `3px solid ${C.accent}`, paddingLeft: 10, margin: "10px 0" }}>{ia.texto}<div style={{ fontSize: 12, color: "var(--c-sub,#a3a9bf)", marginTop: 6 }}>Respuesta automática: puede equivocarse.</div></div>}{ia.estado && <div role="status" style={{ fontSize: 13, color: C.warn, margin: "8px 0" }}>{ia.estado}</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>{buscado && <><button style={{ ...ghostButtonStyle, color: C.text }} onClick={() => { setAbierto(false); abrirAyuda({ preguntar: buscado }) }}>🙋 No es eso: preguntar</button>{!ia.texto && <button style={{ ...ghostButtonStyle, color: C.text }} disabled={ia.estado === "Pensando..."} onClick={preguntarIa}>✨ Preguntarle a la inteligencia artificial</button>}</>}
        <button style={{ ...ghostButtonStyle, color: C.accent, borderColor: C.accent }} onClick={() => { setAbierto(false); abrirAyuda(buscado && halladas.length ? { buscar: buscado } : {}) }}>Ver toda la ayuda</button></div>
    </section>}
  </>
}
