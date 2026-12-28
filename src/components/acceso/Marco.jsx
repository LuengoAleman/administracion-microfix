import { C, cardStyle } from "../../styles/theme.js"
export const enlaceStyle = { background: "none", border: "none", color: C.accent, cursor: "pointer", fontSize: 13, fontFamily: "inherit", padding: 6, textDecoration: "underline" }
export const formStyle = { display: "flex", flexDirection: "column", gap: 14 }
export function Marco({ titulo, texto, children }) {
  return <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: "system-ui,'Segoe UI',sans-serif", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
    <div style={{ ...cardStyle, width: "100%", maxWidth: 380, borderColor: C.accent }}>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{ width: 60, height: 60, background: C.accent, borderRadius: 14, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, fontSize: 24, color: C.bg, margin: "0 auto 14px" }}>MX</div>
        <div style={{ fontSize: 22, fontWeight: 800 }}>{titulo}</div>
        {texto && <div style={{ fontSize: 13, color: "var(--c-sub,#a3a9bf)", marginTop: 6, lineHeight: 1.5 }}>{texto}</div>}
      </div>
      {children}
    </div>
  </div>
}
export const Aviso = ({ children, ok }) => children ? <div role="alert" style={{ color: ok ? C.accent : "#ff8fa3", fontSize: 13, textAlign: "center", lineHeight: 1.5 }}>{children}</div> : null
