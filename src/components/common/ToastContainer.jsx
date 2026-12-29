import { ALTO_BARRA, esCelular } from "../../hooks/useCelular.js"
import { C } from "../../styles/theme.js"
const COLOR = { ok: C.accent, err: C.danger, warn: C.warn }
export function ToastContainer({ toasts, cerrar }) {
  return <div style={{ position: "fixed", bottom: esCelular() ? ALTO_BARRA + 12 : 20, right: 20, left: 20, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, zIndex: 999, pointerEvents: "none" }}>
    {toasts.map(t => <div key={t.id} role={t.type === "err" ? "alert" : "status"} style={{ display: "flex", gap: 12, alignItems: "center", maxWidth: 460, pointerEvents: "auto", background: COLOR[t.type] || C.warn, color: t.type === "err" ? "#1d0207" : C.bg, padding: "10px 18px", borderRadius: 10, fontSize: t.type === "err" ? 15 : 13, fontWeight: 700, boxShadow: "0 4px 20px rgba(0,0,0,.4)" }}><span>{t.msg}</span>{t.type === "err" && <button aria-label="Cerrar aviso" onClick={() => cerrar(t.id)} style={{ background: "none", border: "1px solid currentColor", borderRadius: 7, color: "inherit", font: "inherit", padding: "4px 10px", cursor: "pointer" }}>Entendido</button>}</div>)}
  </div>
}
