import { supabase } from "../supabase.js"
export async function saveCompra(payload, id) {
  const query = id ? supabase.from("compras").update(payload).eq("id", id) : supabase.from("compras").insert(payload)
  return query.select().single()
}
export const recibirCompra = (id, costo) => supabase.rpc("recibir_compra", { p_id: id, p_costo: costo })
export const deleteCompra = id => supabase.from("compras").delete().eq("id", id)
