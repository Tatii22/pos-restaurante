import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, ReceiptText, Search } from "lucide-react";
import { posApi } from "../shared/api/posApi";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import { useTurnoStore } from "../shared/store/turnoStore";
import type { Venta } from "../shared/types";
import { money, numeroPedido, numeroTurno } from "../shared/utils";
import { FiltrosHistorial } from "./historial/FiltrosHistorial";
import { ListaVentas } from "./historial/ListaVentas";
import { ModalAnularVenta } from "./historial/ModalAnularVenta";
import { ModalDetalleVenta } from "./historial/ModalDetalleVenta";
import { filtrarSinEstado, SIN_FILTROS, type FiltroEstado, type Filtros } from "./historial/ventaHistorial";
import { useAvisoTemporal } from "./ventas/useAvisoTemporal";

const TAMANO_PAGINA = 200;

/** Todas las ventas del turno (sin repetir, por si entra una venta mientras se cargan las páginas). */
async function cargarVentasTurno(turnoId: number): Promise<Venta[]> {
  const ventas = new Map<number, Venta>();
  for (let page = 0; ; page++) {
    const pagina = await posApi.getVentas({ turnoId, page, size: TAMANO_PAGINA });
    pagina.content.forEach((v) => ventas.set(v.id, v));
    if (pagina.content.length === 0 || page + 1 >= (pagina.page?.totalPages ?? 1)) return [...ventas.values()];
  }
}

/** Ventas terminadas del turno abierto: consultar, reimprimir la factura y anular. */
export function HistorialVentasPage() {
  const { turno, isActivo, setTurno } = useTurnoStore();
  const qc = useQueryClient();
  const [filtros, setFiltros] = useState<Filtros>(SIN_FILTROS);
  const [detalleId, setDetalleId] = useState<number | null>(null);
  const [anularId, setAnularId] = useState<number | null>(null);
  const aviso = useAvisoTemporal<string | null>(null, 6000);

  const listQ = useQuery({
    queryKey: ["historial-turno-ventas", turno?.id],
    enabled: !!turno?.id && isActivo(),
    queryFn: () => cargarVentasTurno(turno!.id)
  });

  const anularM = useMutation({
    mutationFn: ({ venta, motivo }: { venta: Venta; motivo: string }) => posApi.anular(venta.id, { motivo }),
    onSuccess: async (_, { venta }) => {
      await qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      await qc.invalidateQueries({ queryKey: ["historial-turno-venta-detalle", venta.id] });
      await qc.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      await qc.invalidateQueries({ queryKey: ["inventario-ventas"] });
      await qc.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      await qc.invalidateQueries({ queryKey: ["meseros-pendientes"] });
      posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
      setAnularId(null);
      aviso.mostrar(`La venta #${numeroPedido(venta)} quedó anulada.`);
    }
  });

  const reimprimirM = useMutation({
    mutationFn: (venta: Venta) => posApi.reimprimirFactura(venta.id),
    onSuccess: (_, venta) => {
      // El backend no informa si la impresora falló: no se afirma que salió
      aviso.mostrar(`Factura de la venta #${numeroPedido(venta)} enviada a la impresora.`);
      qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
    }
  });

  const terminadas = useMemo(() => (listQ.data ?? []).filter((v) => v.estado !== "EN_PROCESO"), [listQ.data]);
  const sinEstado = useMemo(() => filtrarSinEstado(terminadas, filtros), [terminadas, filtros]);
  const visibles = filtros.estado === "ALL" ? sinEstado : sinEstado.filter((v) => v.estado === filtros.estado);

  if (!turno || !isActivo()) {
    return (
      <section className="card p-4 md:p-6">
        <EmptyState icon={ReceiptText} message="No hay un turno abierto. Aquí verás las ventas cuando la caja abra turno." />
      </section>
    );
  }

  const cuantas = (estado: Venta["estado"]) => sinEstado.filter((v) => v.estado === estado).length;
  const conteo: Record<FiltroEstado, number> = {
    ALL: sinEstado.length,
    DESPACHADA: cuantas("DESPACHADA"),
    ANULADA: cuantas("ANULADA"),
    CANCELADA: cuantas("CANCELADA")
  };
  const despachadas = visibles.filter((v) => v.estado === "DESPACHADA");
  const totalDespachado = despachadas.reduce((suma, v) => suma + Number(v.total), 0);
  const hayFiltros = !!filtros.busqueda.trim() || filtros.tipo !== "ALL" || filtros.estado !== "ALL" || filtros.pago !== "ALL";
  const ventaDetalle = terminadas.find((v) => v.id === detalleId);
  const ventaAnular = terminadas.find((v) => v.id === anularId);
  const errorImpresion = reimprimirM.error;

  function limpiarMensajes() {
    aviso.setValor(null);
    reimprimirM.reset();
  }

  function abrirDetalle(venta: Venta) {
    limpiarMensajes();
    setDetalleId(venta.id);
  }

  function abrirAnulacion(venta: Venta) {
    limpiarMensajes();
    anularM.reset();
    setDetalleId(null);
    setAnularId(venta.id);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="text-2xl font-semibold text-pos-forest">Historial de ventas</h1>
          <p className="text-sm text-pos-text/80">Turno #{numeroTurno(turno)}. Toca una venta para ver qué se vendió.</p>
        </div>
        {despachadas.length > 0 && (
          <p className="text-sm tabular-nums text-pos-text/80 sm:text-right">
            {despachadas.length} {despachadas.length === 1 ? "venta despachada" : "ventas despachadas"}
            {hayFiltros && " con estos filtros"}
            <span className="block text-2xl font-bold text-pos-forest">{money.format(totalDespachado)}</span>
          </p>
        )}
      </header>

      {terminadas.length > 0 && (
        <FiltrosHistorial
          filtros={filtros}
          conteo={conteo}
          hayFiltros={hayFiltros}
          onCambiar={(cambios) => setFiltros((f) => ({ ...f, ...cambios }))}
          onLimpiar={() => setFiltros(SIN_FILTROS)}
        />
      )}

      {aviso.valor && !ventaDetalle && (
        <p
          role="status"
          className="flex animate-entrar items-center gap-3 rounded-xl border border-pos-accent/50 bg-pos-accentSoft px-4 py-3 text-sm font-semibold text-pos-forest"
        >
          <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
          {aviso.valor}
        </p>
      )}
      {!!errorImpresion && !ventaDetalle && <ErrorState error={errorImpresion} />}

      {listQ.isLoading && <LoadingState label="Cargando ventas del turno…" rows={6} />}
      {listQ.isError && (
        <div className="space-y-2">
          <ErrorState error={listQ.error} />
          <button type="button" className="btn-ghost min-h-11" onClick={() => listQ.refetch()} disabled={listQ.isFetching}>
            {listQ.isFetching ? "Cargando…" : "Reintentar"}
          </button>
        </div>
      )}

      {listQ.isSuccess && visibles.length === 0 && (
        <section className="card p-4">
          {terminadas.length === 0 ? (
            <EmptyState icon={ReceiptText} message="Aún no hay ventas en este turno." />
          ) : (
            <EmptyState
              icon={Search}
              message="Ninguna venta coincide con los filtros."
              action={
                <button type="button" className="btn-soft mt-2 min-h-11" onClick={() => setFiltros(SIN_FILTROS)}>
                  Ver todas las ventas
                </button>
              }
            />
          )}
        </section>
      )}
      {visibles.length > 0 && (
        <ListaVentas
          ventas={visibles}
          reimprimiendoId={reimprimirM.isPending ? reimprimirM.variables.id : null}
          onDetalle={abrirDetalle}
          onReimprimir={(venta) => reimprimirM.mutate(venta)}
          onAnular={abrirAnulacion}
        />
      )}

      {ventaDetalle && (
        <ModalDetalleVenta
          venta={ventaDetalle}
          reimprimiendo={reimprimirM.isPending}
          avisoImpresion={aviso.valor}
          errorImpresion={errorImpresion}
          onClose={() => {
            limpiarMensajes();
            setDetalleId(null);
          }}
          onReimprimir={() => reimprimirM.mutate(ventaDetalle)}
          onAnular={() => abrirAnulacion(ventaDetalle)}
        />
      )}
      {ventaAnular && (
        <ModalAnularVenta
          venta={ventaAnular}
          guardando={anularM.isPending}
          error={anularM.error}
          onCancelar={() => setAnularId(null)}
          onAnular={(motivo) => anularM.mutate({ venta: ventaAnular, motivo })}
        />
      )}
    </div>
  );
}
