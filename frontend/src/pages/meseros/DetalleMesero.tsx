import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { EmptyState, ErrorState, LoadingState } from "../../shared/EstadosVista";
import { money, numeroPedido } from "../../shared/utils";
import type { FiltroPagoMesero, MeseroPendientes, VentaMesero } from "../../shared/types";
import type { ConfirmacionPendiente } from "./ModalConfirmarEntrega";
import { horaVenta, sumarVentas, tipoPago } from "./pagoMesero";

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
  cargandoTodo: boolean;
  onConfirmar: (c: ConfirmacionPendiente) => void;
  /** Confirma todo lo pendiente con ese filtro, también lo que no se ha cargado. */
  onConfirmarTodo: (tipo: FiltroPagoMesero) => void;
};

const CONFIRMAR_TODO: Record<FiltroPagoMesero, string> = {
  TODAS: "Confirmar todo",
  EFECTIVO: "Confirmar las de efectivo",
  TRANSFERENCIA: "Confirmar las de transferencia"
};

/** Cómo pagó el cliente; en las mixtas, cuánto fue de cada forma. */
function FormaPagoVenta({ venta }: { venta: VentaMesero }) {
  const tipo = tipoPago(venta);
  if (tipo === "Efectivo") return <span className="text-pos-text/80">Efectivo</span>;
  if (tipo === "Transferencia") return <span className="font-semibold text-pos-info">Transferencia</span>;
  return (
    <span className="tabular-nums">
      <span className="whitespace-nowrap text-pos-text/80">Efectivo {money.format(Number(venta.pagoEfectivo))} +</span>{" "}
      <span className="whitespace-nowrap font-semibold text-pos-info">Transferencia {money.format(Number(venta.pagoTransferencia))}</span>
    </span>
  );
}

/**
 * Ventas pendientes de un mesero: filtro por forma de pago, 20 por página con "Ver más"
 * (sin scroll anidado) y selección para confirmar. Se refresca cada 30 s sin perder la
 * selección: solo se descartan las ventas que ya no están pendientes.
 */
export function DetalleMesero({ id, mesero, deshabilitado, cargandoTodo, onConfirmar, onConfirmarTodo }: Props) {
  const [tipo, setTipo] = useState<FiltroPagoMesero>("TODAS");
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());

  const detalleQ = useInfiniteQuery({
    queryKey: [DETALLE_MESERO_KEY, mesero.usuarioId, tipo],
    queryFn: ({ pageParam }) => posApi.getPendientesMesero(mesero.usuarioId, tipo, pageParam, TAMANO_PAGINA),
    initialPageParam: 0,
    getNextPageParam: (ultima) => (ultima.hasNext ? ultima.page + 1 : undefined),
    refetchInterval: 30_000,
    // Al cambiar de filtro se deja la lista anterior hasta que llegue la nueva: no parpadea
    placeholderData: keepPreviousData,
    retry: false
  });

  const bloqueado = deshabilitado || detalleQ.isPlaceholderData;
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
  // Si todo se pagó igual, el filtro no separa nada
  const conFiltros = tipo !== "TODAS" || (!!primera?.cantidadEfectivo && !!primera?.cantidadTransferencia);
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
    <div id={id} className="animate-entrar border-t border-pos-border bg-pos-bg p-3 md:p-4">
      {conFiltros && (
      <div className="flex flex-wrap gap-2" role="group" aria-label={`Filtrar ventas de ${mesero.nombre} por forma de pago`}>
        {FILTROS.map((f) => (
          <button
            key={f.tipo}
            type="button"
            aria-pressed={tipo === f.tipo}
            className={`min-h-11 whitespace-nowrap rounded-full border px-3 text-sm font-medium pulsable focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest sm:px-4 ${
              tipo === f.tipo
                ? "border-pos-forest bg-pos-accentSoft text-pos-forest"
                : "border-pos-border bg-pos-card text-pos-text hover:bg-pos-bg"
            }`}
            onClick={() => cambiarFiltro(f.tipo)}
          >
            {f.etiqueta}
            {conteo[f.tipo] !== undefined && <span className="tabular-nums"> ({conteo[f.tipo]})</span>}
          </button>
        ))}
      </div>
      )}

      {detalleQ.isLoading ? (
        <LoadingState className="mt-3" label="Cargando ventas…" rows={3} />
      ) : detalleQ.isError && ventas.length === 0 ? (
        <ErrorState className="mt-3" error={detalleQ.error} />
      ) : ventas.length === 0 ? (
        <EmptyState message="No hay ventas pendientes con este filtro." />
      ) : (
        <>
          {/* Fija bajo el encabezado: confirmar queda a mano aunque la lista sea larga */}
          <div className="sticky top-[var(--header-h,4rem)] z-10 -mx-3 mt-1 flex flex-col bg-pos-bg px-3 py-2 md:-mx-4 md:px-4 sm:flex-row sm:gap-2 sm:items-center sm:justify-between">
            {seleccionadas.length > 0 ? (
              <button
                type="button"
                className="btn min-h-11 justify-start px-0 text-sm font-semibold underline"
                onClick={() => setSeleccion(new Set())}
                disabled={bloqueado}
              >
                Quitar selección
              </button>
            ) : (
              <p className="flex min-h-11 items-center text-sm text-pos-text/80">Marca pedidos si solo vas a confirmar algunos.</p>
            )}
            <button
              type="button"
              className="btn-primary min-h-11 whitespace-nowrap px-4 tabular-nums"
              onClick={() => (seleccionadas.length > 0 ? confirmarSeleccionadas() : onConfirmarTodo(tipo))}
              aria-busy={cargandoTodo}
              disabled={bloqueado}
            >
              {cargandoTodo
                ? "Cargando…"
                : seleccionadas.length > 0
                  ? `Confirmar ${seleccionadas.length} · ${money.format(montos.efectivo + montos.transferencia)}`
                  : CONFIRMAR_TODO[tipo]}
            </button>
          </div>

          <ul
            className={`mt-2 divide-y divide-pos-border overflow-hidden rounded-xl border border-pos-border bg-pos-card transition-opacity ${
              detalleQ.isPlaceholderData ? "opacity-60" : ""
            }`}
          >
            {ventas.map((venta) => (
              <li key={venta.id}>
                <label className="flex min-h-12 cursor-pointer items-start gap-3 px-3 py-3 text-sm transition hover:bg-pos-bg has-[:checked]:bg-pos-accentSoft/50">
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-pos-forest"
                    checked={seleccion.has(venta.id)}
                    onChange={() => toggle(venta.id)}
                    disabled={bloqueado}
                    aria-label={`Pedido #${numeroPedido(venta)} de ${money.format(venta.total)}`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold tabular-nums">Pedido #{numeroPedido(venta)}</span>
                      <span className="whitespace-nowrap text-xs text-pos-text/80">{horaVenta(venta.fecha)}</span>
                      {venta.paraLlevar && <span className="badge-neutral">Para llevar</span>}
                    </span>
                    {/* `productos` falta si el backend aún no se ha actualizado */}
                    {(venta.productos ?? []).map((p, i) => (
                      <span key={i} className="block break-words">
                        <span className="font-semibold tabular-nums text-pos-forest">{p.cantidad}×</span> {p.nombre}
                        {p.observacion?.trim() && <span className="text-xs text-pos-text/80"> ({p.observacion.trim()})</span>}
                      </span>
                    ))}
                    <span className="mt-0.5 block text-xs">
                      <FormaPagoVenta venta={venta} />
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{money.format(venta.total)}</span>
                </label>
              </li>
            ))}
          </ul>

          {restantes > 0 && (
            <button
              type="button"
              className="btn-ghost mt-2 min-h-11 w-full text-sm"
              onClick={() => detalleQ.fetchNextPage()}
              aria-busy={detalleQ.isFetchingNextPage}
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
