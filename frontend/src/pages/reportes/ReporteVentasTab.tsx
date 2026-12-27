import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { DateRangePicker } from "../../shared/DateRangePicker";
import { EmptyState, ErrorConReintento, LoadingState } from "../../shared/EstadosVista";
import { startOfMonth, today } from "../../shared/dateUtils";
import {
  canalVenta,
  ETIQUETA_CANAL,
  ETIQUETA_METODO,
  fechaHoraCorta,
  metodoPagoVenta,
  money,
  numeroPedido,
  type CanalVista,
  type MetodoPago
} from "../../shared/utils";
import type { Venta } from "../../types";

const METODOS: MetodoPago[] = ["EFECTIVO", "TRANSFERENCIA", "MIXTO", "FIADO"];
const CANALES: CanalVista[] = ["CAJA", "MESERO", "DOMICILIO"];
const PAGINA = 50;

type Grupo = { clave: string; etiqueta: string; cantidad: number; total: number };

function agrupar<K extends string>(ventas: Venta[], claves: K[], deVenta: (v: Venta) => K, etiquetas: Record<K, string>): Grupo[] {
  return claves.map((clave) => {
    const del = ventas.filter((v) => deVenta(v) === clave);
    return { clave, etiqueta: etiquetas[clave], cantidad: del.length, total: del.reduce((a, v) => a + Number(v.total || 0), 0) };
  });
}

/** Reportes › Ventas: detalle de ventas del rango (tabla filtrable, por método y por canal). */
export function ReporteVentasTab() {
  const [fi, setFi] = useState(startOfMonth());
  const [ff, setFf] = useState(today());
  const [metodo, setMetodo] = useState<MetodoPago | "TODOS">("TODOS");
  const [canal, setCanal] = useState<CanalVista | "TODOS">("TODOS");
  const [visibles, setVisibles] = useState(PAGINA);

  const reporteQ = useQuery({
    queryKey: ["reportes-ventas-detalle", fi, ff],
    queryFn: () => posApi.getReporteVentas(fi, ff)
  });

  const ventas = useMemo(
    () => [...(reporteQ.data?.ventas ?? [])].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()),
    [reporteQ.data]
  );
  const porMetodo = useMemo(() => agrupar(ventas, METODOS, metodoPagoVenta, ETIQUETA_METODO), [ventas]);
  const porCanal = useMemo(() => agrupar(ventas, CANALES, canalVenta, ETIQUETA_CANAL), [ventas]);
  const filtradas = useMemo(
    () =>
      ventas.filter(
        (v) => (metodo === "TODOS" || metodoPagoVenta(v) === metodo) && (canal === "TODOS" || canalVenta(v) === canal)
      ),
    [ventas, metodo, canal]
  );
  const totalFiltrado = filtradas.reduce((a, v) => a + Number(v.total || 0), 0);

  return (
    <div className="space-y-4">
      <div className="sm:max-w-xs">
        <DateRangePicker
          fi={fi}
          ff={ff}
          onRangeChange={(a, b) => {
            setFi(a);
            setFf(b);
            setVisibles(PAGINA);
          }}
        />
      </div>

      {reporteQ.isLoading && <LoadingState label="Cargando ventas…" rows={6} />}
      {reporteQ.isError && <ErrorConReintento error={reporteQ.error} onReintentar={() => reporteQ.refetch()} cargando={reporteQ.isFetching} />}

      {reporteQ.isSuccess && (
        <>
          <div className="grid items-start gap-4 md:grid-cols-2">
            <TablaGrupo titulo="Por método de pago" grupos={porMetodo} activo={metodo} onElegir={(c) => setMetodo(c as MetodoPago | "TODOS")} />
            <TablaGrupo titulo="Por canal" grupos={porCanal} activo={canal} onElegir={(c) => setCanal(c as CanalVista | "TODOS")} />
          </div>

          <section className="card overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pos-border px-4 py-3">
              <h2 className="font-semibold text-pos-forest">
                {filtradas.length} {filtradas.length === 1 ? "venta" : "ventas"} ·{" "}
                <span className="tabular-nums">{money.format(totalFiltrado)}</span>
              </h2>
              {(metodo !== "TODOS" || canal !== "TODOS") && (
                <button
                  type="button"
                  className="btn-ghost min-h-11"
                  onClick={() => {
                    setMetodo("TODOS");
                    setCanal("TODOS");
                  }}
                >
                  Quitar filtros
                </button>
              )}
            </div>
            {filtradas.length === 0 ? (
              <EmptyState icon={Receipt} message={ventas.length === 0 ? "No hubo ventas en esas fechas." : "No hay ventas con esos filtros."} />
            ) : (
              <>
              <ul className="divide-y divide-pos-border md:hidden">
                {filtradas.slice(0, visibles).map((v) => (
                  <li key={v.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold">
                        #{numeroPedido(v)} · {ETIQUETA_CANAL[canalVenta(v)]}
                      </p>
                      <p className="tabular-nums text-pos-text/80">{fechaHoraCorta(v.fecha)}</p>
                      <p className="break-words text-pos-text/80">{v.usuarioNombre || v.usuario || "—"}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums">{money.format(v.total)}</p>
                      <p className="text-pos-text/80">{ETIQUETA_METODO[metodoPagoVenta(v)]}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className="th">Pedido</th>
                      <th className="th">Fecha</th>
                      <th className="th">Canal</th>
                      <th className="th">Atendió</th>
                      <th className="th">Método</th>
                      <th className="th-num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtradas.slice(0, visibles).map((v) => (
                      <tr key={v.id} className="border-t border-pos-border">
                        <td className="td whitespace-nowrap font-medium">#{numeroPedido(v)}</td>
                        <td className="td whitespace-nowrap tabular-nums text-pos-text/80">{fechaHoraCorta(v.fecha)}</td>
                        <td className="td">{ETIQUETA_CANAL[canalVenta(v)]}</td>
                        <td className="td">{v.usuarioNombre || v.usuario || "—"}</td>
                        <td className="td">{ETIQUETA_METODO[metodoPagoVenta(v)]}</td>
                        <td className="td-monto font-semibold">{money.format(v.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
            {filtradas.length > visibles && (
              <div className="border-t border-pos-border p-3 text-center">
                <button type="button" className="btn-soft min-h-11" onClick={() => setVisibles((n) => n + PAGINA)}>
                  Mostrar {Math.min(PAGINA, filtradas.length - visibles)} más
                </button>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function TablaGrupo({
  titulo,
  grupos,
  activo,
  onElegir
}: {
  titulo: string;
  grupos: Grupo[];
  activo: string;
  onElegir: (clave: string) => void;
}) {
  const total = grupos.reduce((a, g) => a + g.total, 0);
  return (
    <section className="card overflow-hidden">
      <h2 className="border-b border-pos-border px-4 py-3 font-semibold text-pos-forest">{titulo}</h2>
      <ul className="divide-y divide-pos-border" aria-label={titulo}>
        {grupos.map((g) => {
          const elegido = activo === g.clave;
          return (
            <li key={g.clave}>
              <button
                type="button"
                className={`flex min-h-12 w-full items-center gap-3 px-4 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pos-forest disabled:cursor-default ${
                  elegido ? "bg-pos-accentSoft" : "enabled:hover:bg-pos-bg enabled:active:bg-pos-accentSoft"
                }`}
                onClick={() => onElegir(elegido ? "TODOS" : g.clave)}
                disabled={g.cantidad === 0}
                aria-pressed={elegido}
                title={elegido ? "Quitar filtro" : `Ver solo ${g.etiqueta.toLowerCase()}`}
              >
                <span className={`min-w-0 flex-1 ${g.cantidad === 0 ? "text-pos-text/80" : "font-semibold"}`}>
                  {g.etiqueta} <span className="font-normal tabular-nums text-pos-text/80">({g.cantidad})</span>
                </span>
                {g.cantidad > 0 && (
                  <span className="tabular-nums text-pos-text/80">{total > 0 ? Math.round((g.total / total) * 100) : 0} %</span>
                )}
                <span className="min-w-24 text-right font-semibold tabular-nums">{money.format(g.total)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
