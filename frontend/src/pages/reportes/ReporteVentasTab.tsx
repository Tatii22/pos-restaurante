import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Receipt } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { DateRangePicker } from "../../shared/DateRangePicker";
import { EmptyState, ErrorState, LoadingState } from "../../shared/EstadosVista";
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-pos-muted">Ventas despachadas del período (no incluye anuladas).</p>
        <div className="w-full sm:max-w-xs">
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
      </div>

      {reporteQ.isLoading && <LoadingState label="Cargando ventas…" rows={4} />}
      {reporteQ.isError && <ErrorState error={reporteQ.error} />}

      {reporteQ.isSuccess && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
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
                  className="btn-ghost text-sm"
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
              <EmptyState icon={Receipt} message="No hay ventas con esos filtros en el período." />
            ) : (
              <div className="overflow-x-auto">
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
                        <td className="td whitespace-nowrap tabular-nums text-pos-muted">{fechaHoraCorta(v.fecha)}</td>
                        <td className="td">{ETIQUETA_CANAL[canalVenta(v)]}</td>
                        <td className="td">{v.usuarioNombre || v.usuario || "—"}</td>
                        <td className="td">{ETIQUETA_METODO[metodoPagoVenta(v)]}</td>
                        <td className="td-monto font-semibold">{money.format(v.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {filtradas.length > visibles && (
              <div className="border-t border-pos-border p-3 text-center">
                <button className="btn-soft" onClick={() => setVisibles((n) => n + PAGINA)}>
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
    <section className="card overflow-hidden p-0">
      <h2 className="border-b border-pos-border px-4 py-3 font-semibold text-pos-forest">{titulo}</h2>
      <table className="w-full text-sm">
        <thead>
          <tr>
            <th className="th">Tipo</th>
            <th className="th-num">Ventas</th>
            <th className="th-num">Total</th>
          </tr>
        </thead>
        <tbody>
          {grupos.map((g) => {
            const elegido = activo === g.clave;
            return (
              <tr key={g.clave} className={`border-t border-pos-border ${elegido ? "bg-pos-accentSoft" : ""}`}>
                <td className="td">
                  <button
                    className="text-left font-medium text-pos-forest underline-offset-2 hover:underline disabled:text-pos-muted disabled:no-underline"
                    onClick={() => onElegir(elegido ? "TODOS" : g.clave)}
                    disabled={g.cantidad === 0}
                    aria-pressed={elegido}
                    title={elegido ? "Quitar filtro" : `Ver solo ${g.etiqueta.toLowerCase()}`}
                  >
                    {g.etiqueta}
                  </button>
                </td>
                <td className="td-monto">{g.cantidad}</td>
                <td className="td-monto">{money.format(g.total)}</td>
              </tr>
            );
          })}
          <tr className="border-t border-pos-border font-semibold">
            <td className="td">Total</td>
            <td className="td-monto">{grupos.reduce((a, g) => a + g.cantidad, 0)}</td>
            <td className="td-monto text-pos-forest">{money.format(total)}</td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}
