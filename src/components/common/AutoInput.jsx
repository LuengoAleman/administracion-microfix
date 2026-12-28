import { useState } from "react"
import { inputStyle } from "../../styles/theme.js"
export function AutoInput({ value, onChange, options = [], placeholder, type = "text", ...resto }) {
  const [show, setShow] = useState(false)
  const [activo, setActivo] = useState(-1)
  const filtered = options.filter(o => o?.toLowerCase().includes((value || "").toLowerCase()) && o.toLowerCase() !== (value || "").toLowerCase()).slice(0, 6)
  const abierto = show && filtered.length > 0
  const elegir = o => { onChange(o); setActivo(-1); setShow(false) }
  const tecla = e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { if (!filtered.length) return; e.preventDefault(); setShow(true); setActivo(a => Math.max(-1, Math.min(a + (e.key === "ArrowDown" ? 1 : -1), filtered.length - 1))) }
    // Sin nada marcado, Enter deja lo escrito y sigue con el campo siguiente
    if (e.key === "Enter" && abierto && filtered[activo]) { e.preventDefault(); elegir(filtered[activo]) }
    if (e.key === "Escape") setShow(false)
  }
  return (
    <div style={{ position: "relative" }}>
      <input {...resto} type={type} value={value || ""} placeholder={placeholder} style={inputStyle} autoComplete="off" onKeyDown={tecla}
        onChange={e => { onChange(e.target.value); setActivo(-1); setShow(true) }} onFocus={() => setShow(true)} onBlur={() => setTimeout(() => setShow(false), 150)} />
      {abierto && (
        <div role="listbox" style={{ position: "absolute", top: "100%", left: 0, right: 0, background: "#1e2330", border: "1px solid var(--c-border,#2a2f3e)", borderRadius: 8, zIndex: 50, maxHeight: 220, overflowY: "auto", boxShadow: "0 8px 24px rgba(0,0,0,.5)" }}>
          {filtered.map((o, i) => (
            <div key={o} role="option" aria-selected={i === activo} onMouseDown={() => elegir(o)} onMouseMove={e => { if (e.movementX || e.movementY) setActivo(i) }}
              style={{ padding: "9px 12px", cursor: "pointer", fontSize: 13, color: "#e8ecf4", borderBottom: "1px solid var(--c-border,#2a2f3e)", background: i === activo ? "var(--c-border,#2a2f3e)" : "none", boxShadow: i === activo ? "inset 3px 0 #00e5b4" : "none" }}>{o}</div>
          ))}
        </div>
      )}
    </div>
  )
}
