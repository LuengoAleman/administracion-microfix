import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { ALTO_BARRA } from "../../hooks/useCelular.js"
import { abajo, enOrden, nombreCorto, porGrupos } from "../../logic/menu.js"
import { C, dangerButtonStyle, ghostButtonStyle } from "../../styles/theme.js"

const Numeros = ({ lista = [], style }) => lista.map(a => <b key={a.color} title={a.que} style={{ marginLeft: 6, background: a.color, color: a.texto || C.bg, borderRadius: 20, padding: "1px 7px", fontSize: 12, ...style }}>{a.n}</b>)
const suma = (tabs, avisos) => tabs.reduce((s, t) => s + (avisos[t.id] || []).reduce((x, a) => x + a.cantidad, 0), 0)
const marcada = { background: C.surface2, color: C.accent, border: `1px solid ${C.accent}` }

// Computadora: se ven enteras las que entran; las demás están en el botón Menú. Nunca hay que deslizar
export function BarraArriba({ tabs, tab, ir, avisos, abierto, abrir }) {
  const nav = useRef(null), [entran, setEntran] = useState(99), lista = enOrden(tabs)
  useLayoutEffect(() => {
    const medir = () => { const b = [...nav.current.children]; if (b.length) setEntran(b.filter(x => x.offsetTop === b[0].offsetTop).length) }
    medir(); const o = new ResizeObserver(medir); o.observe(nav.current); [...nav.current.children].forEach(x => o.observe(x)); return () => o.disconnect()
  }, [lista.map(t => t.id).join()])
  const ocultas = lista.slice(entran), actual = ocultas.find(t => t.id === tab), n = suma(ocultas, avisos)
  return <>
    <button data-menu aria-haspopup="dialog" aria-expanded={abierto} onClick={abrir} style={{ ...ghostButtonStyle, flexShrink: 0, whiteSpace: "nowrap", padding: "7px 13px", color: C.text, fontWeight: 700, ...(actual || abierto ? marcada : {}) }}>☰ Menú{actual && ` · ${actual.label}`}{n > 0 && <Numeros lista={[{ n, color: C.warn, que: "Pendientes en las otras pantallas" }]} />}</button>
    <nav ref={nav} aria-label="Pantallas más usadas" style={{ display: "flex", flexWrap: "wrap", columnGap: 4, rowGap: 20, height: 34, overflow: "hidden", flex: 1, minWidth: 0 }}>
      {lista.map((t, i) => <button key={t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => ir(t.id)} style={{ ...ghostButtonStyle, color: C.text, whiteSpace: "nowrap", height: 34, padding: "0 12px", visibility: i < entran ? "visible" : "hidden", ...(tab === t.id ? marcada : {}) }}><span style={{ marginRight: 5 }}>{t.icon}</span>{t.label}<Numeros lista={avisos[t.id]} /></button>)}
    </nav>
  </>
}

// Teléfono: las cuatro principales al alcance del pulgar
export function BarraAbajo({ tabs, tab, inicio, ir, avisos, abierto, abrir }) {
  const lista = abajo(tabs, inicio), resto = tabs.filter(t => !lista.includes(t)), n = suma(resto, avisos), fuera = abierto || !lista.some(t => t.id === tab)
  const boton = si => ({ flex: "1 1 auto", minWidth: 0, height: ALTO_BARRA, position: "relative", background: "none", border: "none", borderTop: `3px solid ${si ? C.accent : "transparent"}`, color: si ? C.accent : C.text, fontFamily: "inherit", fontSize: 11.5, whiteSpace: "nowrap", fontWeight: si ? 800 : 600, cursor: "pointer", padding: 0 })
  const globo = { position: "absolute", top: 3, left: "50%", marginLeft: 8, fontSize: 11, padding: "0 6px" }
  return <nav aria-label="Pantallas más usadas" style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 100, display: "flex", background: C.surface, borderTop: `1px solid ${C.border}` }}>
    {lista.map(t => <button key={t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => ir(t.id)} style={boton(!abierto && tab === t.id)}><span style={{ display: "block", fontSize: 21, lineHeight: 1.25 }}>{t.icon}</span>{nombreCorto(t)}{suma([t], avisos) > 0 && <Numeros style={globo} lista={[{ n: suma([t], avisos), color: C.warn }]} />}</button>)}
    <button data-menu aria-haspopup="dialog" aria-expanded={abierto} onClick={abrir} style={boton(fuera)}><span style={{ display: "block", fontSize: 21, lineHeight: 1.25 }}>☰</span>Menú{n > 0 && <Numeros style={globo} lista={[{ n, color: C.warn }]} />}</button>
  </nav>
}

export function PanelMenu({ tabs, tab, ir, avisos, celular, cerrar, salir }) {
  const caja = useRef(null)
  useEffect(() => {
    caja.current.querySelector("[aria-current]")?.focus({ preventScroll: true })
    const f = e => { if (e.key === "Escape") { cerrar(); document.querySelector("[data-menu]")?.focus() } }
    window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f)
  }, [])
  return <>
    <div aria-hidden onClick={cerrar} style={{ position: "fixed", inset: `53px 0 ${celular ? ALTO_BARRA : 0}px 0`, background: "rgba(0,0,0,.55)", zIndex: 160 }} />
    <section ref={caja} role="dialog" aria-label="Menú" style={{ position: "fixed", zIndex: 161, background: C.surface, border: `1px solid ${C.border}`, overflowY: "auto", overscrollBehavior: "contain", padding: 16, ...(celular ? { left: 0, right: 0, top: 53, bottom: ALTO_BARRA } : { left: 12, top: 58, width: "min(860px, calc(100vw - 24px))", maxHeight: "calc(100vh - 72px)", borderRadius: 14, boxShadow: "0 12px 40px rgba(0,0,0,.6)" }) }}>
      <div style={{ display: "flex", alignItems: "center", marginBottom: 6 }}><b style={{ flex: 1, fontSize: 18 }}>Menú</b><button aria-label="Cerrar menú" onClick={cerrar} style={{ ...ghostButtonStyle, color: C.text, padding: "8px 13px" }}>✕</button></div>
      <div style={{ columns: celular ? 1 : "3 230px", columnGap: 18 }}>
        {porGrupos(tabs).map(([titulo, lista]) => <div key={titulo} style={{ breakInside: "avoid", paddingBottom: 14 }}>
          <h2 style={{ fontSize: 14, margin: "0 0 6px", color: "var(--c-sub,#a3a9bf)" }}>{titulo}</h2>
          <div style={{ display: "grid", gridTemplateColumns: celular ? "1fr 1fr" : "1fr", gap: 6 }}>{lista.map(t => <button key={t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => ir(t.id)} style={{ ...ghostButtonStyle, color: C.text, textAlign: "left", fontSize: 15, padding: celular ? "13px 10px" : "10px 12px", ...(tab === t.id ? marcada : {}) }}><span style={{ marginRight: 8 }}>{t.icon}</span>{t.label}<Numeros lista={avisos[t.id]} /></button>)}</div>
        </div>)}
      </div>
      {celular && <button onClick={salir} style={{ ...dangerButtonStyle, width: "100%", padding: 13, fontSize: 15 }}>Cerrar sesión</button>}
    </section>
  </>
}
