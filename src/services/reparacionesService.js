import { supabase } from "../supabase.js"
export async function saveReparacion(payload, id) {
  if (id) return supabase.from("reparaciones").update(payload).eq("id", id).select().single()
  let orden = payload, res
  // Si otra persona cargó una orden al mismo tiempo, usa el número siguiente
  for (let i = 0; i < 20; i++) {
    res = await supabase.from("reparaciones").insert(orden).select().single()
    const n = /^ORD-(\d+)$/.exec(orden.nro_orden)?.[1]
    if (res.error?.code !== "23505" || !n) return res
    orden = { ...orden, nro_orden: `ORD-${String(Number(n) + 1).padStart(4, "0")}` }
  }
  return res
}
export const updateReparacion = (id, cambios) => supabase.from("reparaciones").update(cambios).eq("id", id).select().single()
export const deleteReparacion = id => supabase.from("reparaciones").delete().eq("id", id)
