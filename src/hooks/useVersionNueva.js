import { useEffect, useState } from "react"
const programa = html => /<script[^>]+src="([^"]*\/assets\/[^"]+)"/.exec(html)?.[1]
const escrito = () => [...document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=color]),textarea")].some(x => x.value)
// Una pestaña abierta hace días sigue con el programa viejo. Se compara con el publicado y se actualiza sola si no hay nada a medio cargar
export function useVersionNueva(pendiente) {
  const [hay, setHay] = useState(false)
  useEffect(() => {
    const propio = [...document.scripts].map(s => s.getAttribute("src")).find(s => s?.includes("/assets/"))
    if (!propio) return
    let ultima = 0
    async function mirar(volvio) {
      if (Date.now() - ultima < 60000) return
      ultima = Date.now()
      try {
        const r = await fetch("/index.html", { cache: "no-store" }), nuevo = r.ok && programa(await r.text())
        if (!nuevo || nuevo === propio) return
        setHay(true)
        if (!volvio || pendiente() || escrito() || sessionStorage.getItem("actualizado-a") === nuevo) return
        sessionStorage.setItem("actualizado-a", nuevo); window.location.reload()
      } catch { /* sin internet: se prueba después */ }
    }
    const ver = () => { if (document.visibilityState === "visible") mirar(true) }
    const cada = setInterval(() => mirar(false), 300000)
    document.addEventListener("visibilitychange", ver); window.addEventListener("focus", ver)
    return () => { clearInterval(cada); document.removeEventListener("visibilitychange", ver); window.removeEventListener("focus", ver) }
  }, [])
  return hay
}
