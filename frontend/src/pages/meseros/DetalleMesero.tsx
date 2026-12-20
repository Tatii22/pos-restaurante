import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { EmptyState, ErrorState, LoadingState } from "../../shared/EstadosVista";
import { money, numeroPedido } from "../../shared/utils";
import type { FiltroPagoMesero, MeseroPendientes, VentaMesero } from "../../shared/types";
import type { ConfirmacionPendiente } from "./ModalConfirmarEntrega";
import { horaVenta, sumarVentas } from "./pagoMesero";

export const DETALLE_MESERO_KEY = "meseros-pendientes-detalle";
const TAMANO_PAGINA = 20;

const FILTROS: { tipo: FiltroPagoMesero; etiqueta: string }[] = [
  { tipo: "TODAS", etiqueta: "Todas" },
  { tipo: "EFECTIVO", etiqueta: "Efectivo" },
  { tipo: "TRANSFERENCIA", etiqueta: "Transferencia" }
];

type Props = {
  id: string;
  mesero: MeseroPendientes;
  deshabilitado: boolean;
  onConfirmar: (c: ConfirmacionPendiente) => void;
};

/** Efectivo y transferencia de una venta en una línea: completo en escritorio, la transferencia en móvil. */
function Desglose({ venta }: { venta: VentaMesero }) {
  const efectivo = Number(venta.pagoEfectivo);
  const transferencia = Number(venta.pagoTransferencia);
  return (
    <span className="min-w-0 truncate text-xs tabular-nums">
      {efectivo > 0 && (
        <span className={`text-pos-muted ${transferencia > 0 ? "hidden sm:inline" : ""}`}>
          Ef. {money.format(efectivo)}
        </span>
      )}
      {efectivo > 0 && transferencia > 0 && <span className="hidden text-pos-muted sm:inline"> · </span>}
      {transferencia > 0 && <span className="font-semibold text-pos-info">Tr. {money.format(transferencia)}</span>}
    </span>
  );
}

/**
 * Ventas pendientes de un mesero: filtro por forma de pago, 20 por página con "Ver más"
 * (sin scroll anidado) y selección para confirmar. Se refresca cada 30 s sin perder la
 * selección: solo se descartan las ventas que ya no están pendientes.
 */
export function DetalleMesero({ id, mesero, deshabilitado, onConfirmar }: Props) {
  const [tipo, setTipo] = useState<FiltroPagoMesero>("TODAS");
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());

  const detalleQ = useInfiniteQuery({
    queryKey: [DETALLE_MESERO_KEY, mesero.usuarioId, tipo],
    queryFn: ({ pageParam }) => posApi.getPendientesMesero(mesero.usuarioId, tipo, pageParam, TAMANO_PAGINA),
    initialPageParam: 0,
    getNextPageParam: (ultima) => (ultima.hasNext ? ultima.page + 1 : undefined),
    refetchInterval: 30_000,
    retry: false
  });

  const paginas = detalleQ.data?.pages ?? [];
  const primera = paginas[0];
  const ultima = paginas[paginas.length - 1];

  // Al refrescar, las páginas pueden correrse si se confirmaron ventas: sin duplicados.
  const ventas = useMemo(() => {
    const vistas = new Set<number>();
    return paginas.flatMap((p) => p.ventas).filter((v) => !vistas.has(v.id) && vistas.add(v.id));
  }, [paginas]);

  useEffect(() => {
    if (!detalleQ.data) return;
    const pendientes = new Set(ventas.map((v) => v.id));
    setSeleccion((prev) => {
      const quedan = [...prev].filter((v) => pendientes.has(v));
      return quedan.length === prev.size ? prev : new Set(quedan);
    });
  }, [ventas, detalleQ.data]);

  const seleccionadas = ventas.filter((v) => seleccion.has(v.id));
  const montos = sumarVentas(seleccionadas);
  const todasVisiblesMarcadas = ventas.length > 0 && seleccionadas.length === ventas.length;
  const restantes = Math.max(0, (ultima?.totalElements ?? 0) - ventas.length);

  function cambiarFiltro(nuevo: FiltroPagoMesero) {
    if (nuevo === tipo) return;
    setTipo(nuevo);
    setSeleccion(new Set());
  }

  function toggle(ventaId: number) {
    setSeleccion((prev) => {
      const next = new Set(prev);
      if (next.has(ventaId)) next.delete(ventaId);
      else next.add(ventaId);
      return next;
    });
  }

  function confirmarSeleccionadas() {
    if (seleccionadas.length === 0) return;
    onConfirmar({
      usuarioId: mesero.usuarioId,
      nombre: mesero.nombre,
      ventaIds: seleccionadas.map((v) => v.id),
      cantidad: seleccionadas.length,
      ...montos
    });
  }

  const conteo: Record<FiltroPagoMesero, number | undefined> = {
    TODAS: primera?.cantidadTodas,
    EFECTIVO: primera?.cantidadEfectivo,
    TRANSFERENCIA: primera?.cantidadTransferencia
  };

  return (
    <div id={id} className="border-t border-pos-border bg-pos-bg/60 px-3 py-3 md:px-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={`Filtrar ventas de ${mesero.nombre} por forma de pago`}>
        {FILTROS.map((f) => (
          <button
            key={f.tipo}
            type="button"
            aria-pressed={tipo === f.tipo}
            className={`min-h-[36px] whitespace-nowrap rounded-full border px-3 text-sm font-semibold ${
              tipo === f.tipo
                ? "border-pos-accent bg-pos-accentSoft text-pos-forest"
                : "border-pos-border bg-pos-card text-pos-muted hover:text-pos-text"
            }`}
            onClick={() => cambiarFiltro(f.tipo)}
          >
            {f.etiqueta}
            {conteo[f.tipo] !== undefined && <span className="tabular-nums"> ({conteo[f.tipo]})</span>}
          </button>
        ))}
      </div>

      {detalleQ.isLoading ? (
        <LoadingState className="mt-3" label="Cargando ventas…" rows={3} />
      ) : detalleQ.isError && ventas.length === 0 ? (
        <ErrorState className="mt-3" error={detalleQ.error} />
      ) : ventas.length === 0 ? (
        <EmptyState message="No hay ventas pendientes con este filtro." />
      ) : (
        <>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-semibold">
              <input
                type="checkbox"
                className="h-5 w-5 accent-pos-accent"
                checked={todasVisiblesMarcadas}
                onChange={(e) => setSeleccion(e.target.checked ? new Set(ventas.map((v) => v.id)) : new Set())}
                disabled={deshabilitado}
              />
              Seleccionar todas las visibles
            </label>
            <button
              type="button"
              className="btn-primary min-h-[44px] whitespace-nowrap px-4 text-sm"
              onClick={confirmarSeleccionadas}
              disabled={deshabilitado || seleccionadas.length === 0}
            >
              Confirmar seleccionadas
              {seleccionadas.length > 0 && (
                <span className="tabular-nums">
                  {" "}
                  ({seleccionadas.length} · {money.format(montos.efectivo + montos.transferencia)})
                </span>
              )}
            </button>
          </div>

          <ul className="mt-2 divide-y divide-pos-border rounded-xl border border-pos-border bg-pos-card">
            {ventas.map((venta) => (
              <li key={venta.id}>
                <label className="flex h-9 cursor-pointer items-center gap-2 px-2 text-sm hover:bg-pos-bg sm:gap-3 sm:px-3">
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 accent-pos-accent"
                    checked={seleccion.has(venta.id)}
                    onChange={() => toggle(venta.id)}
                    disabled={deshabilitado}
                    aria-label={`Pedido #${numeroPedido(venta)} de ${money.format(venta.total)}`}
                  />
                  <span className="w-14 shrink-0 font-semibold tabular-nums">#{numeroPedido(venta)}</span>
                  <span className="w-[4.5rem] shrink-0 whitespace-nowrap text-xs text-pos-muted">{horaVenta(venta.fecha)}</span>
                  <span className="flex min-w-0 flex-1">
                    <Desglose venta={venta} />
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{money.format(venta.total)}</span>
                </label>
              </li>
            ))}
          </ul>

          {restantes > 0 && (
            <button
              type="button"
              className="btn-ghost mt-2 min-h-[44px] w-full text-sm"
              onClick={() => detalleQ.fetchNextPage()}
              disabled={detalleQ.isFetchingNextPage}
            >
              {detalleQ.isFetchingNextPage ? "Cargando…" : `Ver más (${restantes} restantes)`}
            </button>
          )}
          {detalleQ.isError && <ErrorState className="mt-2" error={detalleQ.error} />}
        </>
      )}
    </div>
  );
}
