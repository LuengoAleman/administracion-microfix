import { useCallback, useState } from "react"
let n = 0
// Los errores quedan en pantalla hasta que alguien los cierra; el resto se va solo
export function useToast() {
  const [toasts, setToasts] = useState([])
  const cerrar = useCallback(id => setToasts(t => t.filter(x => x.id !== id)), [])
  const add = useCallback((msg, type = "ok") => {
    const id = ++n
    setToasts(t => [...t.filter(x => x.msg !== msg), { id, msg, type }].slice(-4))
    if (type !== "err") setTimeout(() => cerrar(id), type === "warn" ? 6000 : 3500)
  }, [cerrar])
  return { toasts, add, cerrar }
}
