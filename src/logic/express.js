// Las mismas cuentas que la base (supabase/express.sql). El monto que vale es siempre el de la base
const redondo = (n, a) => Math.round(n / a) * a
export const costoExpress = (precio, x) => !x ? 0 : Math.max(redondo(Number(precio || 0) * x.pct / 100, 1000), Number(x.minimo) || 0)
export function cuentas({ precio, express, op, senaFija = 0 }) {
  const p = Number(precio) || 0, extra = express ? costoExpress(p, op?.express) : 0, pct = express ? op?.express?.sena_pct || 0 : op?.sena_pct || 0
  const sena = pct > 0 && p > 0 ? redondo((p + extra) * pct / 100, 100) : express && pct > 0 ? Math.max(Number(senaFija) || 0, redondo(extra * pct / 100, 100)) : Number(senaFija) || 0
  return { precio: p, extra, total: p + extra, sena, resto: p > 0 ? Math.max(0, p + extra - sena) : 0, pct: p > 0 ? pct : 0 }
}
