// Recibe los avisos del taller aunque la app esté cerrada. No guarda páginas ni datos.
const VIBRA = { urgente: [500, 150, 500, 150, 500, 150, 900], compra: [200, 100, 200], tarea: [250], info: [80] }
self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()))
const paneles = async () => (await self.clients.matchAll({ type: "window", includeUncontrolled: true }))
self.addEventListener("push", e => e.waitUntil((async () => {
  let a = {}
  try { a = e.data.json() } catch { a = { titulo: "Hay una novedad en el taller" } }
  const abiertos = await paneles()
  abiertos.forEach(c => c.postMessage({ aviso: a.id || true }))
  const aLaVista = abiertos.some(c => c.visibilityState === "visible")
  // Con la app a la vista suena la app, con su propio tono; acá queda en silencio
  await self.registration.showNotification(a.titulo, { body: a.texto || "", tag: `aviso-${a.id || "x"}`, icon: "/icono-192.png", badge: "/icono-192.png", data: { tab: a.tab || "" },
    silent: aLaVista, vibrate: aLaVista ? undefined : VIBRA[a.nivel] || VIBRA.info, requireInteraction: a.nivel === "urgente", renotify: false })
})()))
self.addEventListener("notificationclick", e => {
  e.notification.close()
  const tab = /^[a-z]{2,20}$/.test(e.notification.data?.tab || "") ? e.notification.data.tab : ""
  e.waitUntil((async () => {
    const c = (await paneles()).find(x => new URL(x.url).searchParams.has("panel")) || null
    if (c) { await c.focus(); return c.postMessage({ ir: tab }) }
    return self.clients.openWindow(`/?panel${tab ? `&ir=${tab}` : ""}`)
  })())
})
