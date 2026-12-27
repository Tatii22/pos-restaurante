import { useEffect, useMemo, useState } from "react";
import { Filter, ReceiptText, Search, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { EtiquetaMesero } from "./meseros/EtiquetaMesero";
import type { Venta, VentaDetalle } from "../shared/types";
import { useTurnoStore } from "../shared/store/turnoStore";
import { ETIQUETA_METODO, fechaHoraCorta, getErrorMessageExcept, getFieldError, metodoPagoVenta, money, numeroPedido, numeroTurno } from "../shared/utils";
import { Atendio } from "./historial/Atendio";
import { MenuAccionesVenta } from "./historial/MenuAccionesVenta";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../shared/EstadosVista";

type FiltroTipo = "ALL" | "LOCAL" | "DOMICILIO" | "PARA_LLEVAR";
type FiltroEstado = "ALL" | "EN_PROCESO" | "DESPACHADA" | "CANCELADA" | "ANULADA";
type FiltroPago = "ALL" | "EFECTIVO" | "TRANSFERENCIA" | "MIXTO";

function tipoVentaLabel(venta: Venta): string {
  if (venta.tipoVenta === "LOCAL" && venta.paraLlevar) return "Para llevar";
  if (venta.tipoVenta === "DOMICILIO") return "Domicilio";
  return "Local";
}

const ETIQUETA_ESTADO: Record<Venta["estado"], string> = {
  EN_PROCESO: "En proceso",
  DESPACHADA: "Despachada",
  CANCELADA: "Cancelada",
  ANULADA: "Anulada"
};

function estadoClass(estado: Venta["estado"]): string {
  if (estado === "DESPACHADA") return "badge-success";
  if (estado === "ANULADA") return "badge-danger";
  if (estado === "CANCELADA") return "badge-neutral";
  return "badge-warning";
}


function fechaHora(value?: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function hasText(value?: string | null): boolean {
  return !!value && value.trim().length > 0;
}

function hasPositiveNumber(value?: number | null): boolean {
  return value != null && Number(value) > 0;
}

function coincideBusqueda(venta: Venta, term: string): boolean {
  if (!term) return true;
  const text = [
    venta.numeroEnTurno ?? "",
    venta.id,
    venta.clienteNombre || "",
    venta.telefono || "",
    venta.estado,
    metodoPagoVenta(venta),
    tipoVentaLabel(venta)
  ]
    .join(" ")
    .toLowerCase();
  return text.includes(term);
}

export function HistorialVentasPage() {
  const { turno, isActivo, setTurno } = useTurnoStore();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<FiltroTipo>("ALL");
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>("ALL");
  const [filtroPago, setFiltroPago] = useState<FiltroPago>("ALL");
  const [selectedVentaId, setSelectedVentaId] = useState<number | null>(null);
  const [confirmAnularId, setConfirmAnularId] = useState<number | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");

  const listQ = useQuery({
    queryKey: ["historial-turno-ventas", turno?.id],
    enabled: !!turno?.id && isActivo(),
    queryFn: () =>
      posApi.getVentas({
        turnoId: turno?.id,
        page: 0,
        size: 200
      })
  });

  const detalleQ = useQuery({
    queryKey: ["historial-turno-venta-detalle", selectedVentaId],
    enabled: !!selectedVentaId,
    queryFn: () => posApi.getVentaById(selectedVentaId as number)
  });

  const anularM = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => posApi.anular(id, { motivo }),
    onSuccess: async (_, variables) => {
      await qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      await qc.invalidateQueries({ queryKey: ["historial-turno-venta-detalle", variables.id] });
      await qc.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      await qc.invalidateQueries({ queryKey: ["inventario-ventas"] });
      await qc.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      await qc.invalidateQueries({ queryKey: ["meseros-pendientes"] });
      posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
      setConfirmAnularId(null);
      setMotivoAnulacion("");
    }
  });

  const reimprimirM = useMutation({
    mutationFn: (id: number) => posApi.reimprimirFactura(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
    }
  });


  const ventas = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (listQ.data?.content || [])
      .filter((venta) => venta.estado !== "EN_PROCESO")
      .filter((venta) => coincideBusqueda(venta, term))
      .filter((venta) => {
        if (filtroTipo === "ALL") return true;
        if (filtroTipo === "PARA_LLEVAR") return venta.tipoVenta === "LOCAL" && !!venta.paraLlevar;
        return venta.tipoVenta === filtroTipo && !venta.paraLlevar;
      })
      .filter((venta) => (filtroEstado === "ALL" ? true : venta.estado === filtroEstado))
      .filter((venta) => (filtroPago === "ALL" ? true : metodoPagoVenta(venta) === filtroPago));
  }, [filtroEstado, filtroPago, filtroTipo, listQ.data?.content, search]);

  const selectedVenta = useMemo(
    () => ventas.find((venta) => venta.id === selectedVentaId) || (listQ.data?.content || []).find((venta) => venta.id === selectedVentaId) || null,
    [listQ.data?.content, selectedVentaId, ventas]
  );

  if (!turno || !isActivo()) {
    return (
      <div className="card p-4">
        <p className="text-sm text-pos-muted">No hay turno activo. El historial del turno solo aparece cuando caja tiene un turno abierto.</p>
      </div>
    );
  }

  const hayFiltros = !!search.trim() || filtroTipo !== "ALL" || filtroEstado !== "ALL" || filtroPago !== "ALL";
  const sinVentasEnTurno = (listQ.data?.content || []).filter((venta) => venta.estado !== "EN_PROCESO").length === 0;
  const emptyVentas = hayFiltros && !sinVentasEnTurno ? (
    <EmptyState icon={Search} message="No hay ventas que coincidan con los filtros actuales." />
  ) : (
    <EmptyState icon={ReceiptText} message="Aún no hay ventas registradas en este turno." />
  );

  function abrirAnulacion(id: number) {
    anularM.reset();
    setConfirmAnularId(id);
    setMotivoAnulacion("");
  }

  function reimprimirLabel(id: number) {
    return reimprimirM.isPending && reimprimirM.variables === id ? "Reimprimiendo…" : "Reimprimir";
  }

  return (
    <div className="grid gap-4">
      <section className="card p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-pos-forest">Historial de ventas del turno</h1>
            <p className="text-sm text-pos-muted">Turno #{numeroTurno(turno)} · <span className="font-semibold text-pos-text">{ventas.length}</span> {ventas.length === 1 ? "venta" : "ventas"}</p>
          </div>
          <div className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-pos-muted">
            <Filter size={18} />
            <span>Filtra por tipo, estado y pago, y abre cada venta para ver su detalle.</span>
          </div>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="label">
            Buscar
            <input
              className="input mt-1"
              value={search}
              onChange={(e) => setSearch(e.target.value.slice(0, 80))}
              placeholder="Número, cliente, teléfono…"
              maxLength={80}
            />
          </label>

          <label className="label">
            Tipo
            <select className="input mt-1" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value as FiltroTipo)}>
              <option value="ALL">Todos</option>
              <option value="LOCAL">Local</option>
              <option value="PARA_LLEVAR">Para llevar</option>
              <option value="DOMICILIO">Domicilio</option>
            </select>
          </label>

          <label className="label">
            Estado
            <select className="input mt-1" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value as FiltroEstado)}>
              <option value="ALL">Todos</option>
              <option value="DESPACHADA">Despachada</option>
              <option value="ANULADA">Anulada</option>
              <option value="CANCELADA">Cancelada</option>
            </select>
          </label>

          <label className="label">
            Pago
            <select className="input mt-1" value={filtroPago} onChange={(e) => setFiltroPago(e.target.value as FiltroPago)}>
              <option value="ALL">Todos</option>
              <option value="EFECTIVO">Efectivo</option>
              <option value="TRANSFERENCIA">Transferencia</option>
              <option value="MIXTO">Mixto</option>
            </select>
          </label>
        </div>
      </section>

      {listQ.isLoading && <LoadingState label="Cargando ventas del turno…" rows={5} />}
      {listQ.isError && <ErrorState error={listQ.error} />}
      {reimprimirM.isError && <ErrorState error={reimprimirM.error} />}

      {listQ.isSuccess && (
      <>
      <section className="card p-3 md:hidden">
        <div className="grid gap-3">
          {ventas.map((venta) => (
            <div key={venta.id} className="rounded-xl border border-pos-border p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">
                    #{numeroPedido(venta)} <span className="font-normal text-pos-muted">· {fechaHoraCorta(venta.fecha)}</span>
                  </p>
                  {venta.clienteNombre && <p className="truncate text-sm">{venta.clienteNombre}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className={estadoClass(venta.estado)}>{ETIQUETA_ESTADO[venta.estado]}</span>
                  <MenuAccionesVenta
                    etiqueta={`venta #${numeroPedido(venta)}`}
                    puedeAnular={venta.estado === "DESPACHADA"}
                    reimprimiendo={reimprimirM.isPending}
                    textoReimprimir={reimprimirLabel(venta.id)}
                    onDetalle={() => setSelectedVentaId(venta.id)}
                    onReimprimir={() => reimprimirM.mutate(venta.id)}
                    onAnular={() => abrirAnulacion(venta.id)}
                  />
                </div>
              </div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-pos-muted">Atendió</dt>
                <dd><Atendio venta={venta} /></dd>
                <dt className="text-pos-muted">Tipo</dt>
                <dd>{tipoVentaLabel(venta)}</dd>
                <dt className="text-pos-muted">Pago</dt>
                <dd>{ETIQUETA_METODO[metodoPagoVenta(venta)]}</dd>
                <dt className="text-pos-muted">Total</dt>
                <dd className="font-semibold tabular-nums">{money.format(venta.total)}</dd>
              </dl>
            </div>
          ))}
          {!ventas.length && emptyVentas}
        </div>
      </section>

      <section className="card hidden overflow-x-auto p-0 md:block">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="th">N.º</th>
              <th className="th">Fecha</th>
              <th className="th">Cliente</th>
              <th className="th">Atendió</th>
              <th className="th">Tipo</th>
              <th className="th">Estado</th>
              <th className="th">Pago</th>
              <th className="th-num">Total</th>
              <th className="th text-right">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ventas.map((venta) => (
              <tr key={venta.id} className="border-t border-pos-border">
                <td className="td whitespace-nowrap font-semibold">#{numeroPedido(venta)}</td>
                <td className="td whitespace-nowrap tabular-nums">{fechaHoraCorta(venta.fecha)}</td>
                <td className="td max-w-[10rem] truncate" title={venta.clienteNombre || ""}>
                  {venta.clienteNombre || <span className="text-pos-muted">—</span>}
                </td>
                <td className="td"><Atendio venta={venta} /></td>
                <td className="td whitespace-nowrap">{tipoVentaLabel(venta)}</td>
                <td className="td">
                  <span className={estadoClass(venta.estado)}>{ETIQUETA_ESTADO[venta.estado]}</span>
                </td>
                <td className="td">{ETIQUETA_METODO[metodoPagoVenta(venta)]}</td>
                <td className="td-monto font-semibold">{money.format(venta.total)}</td>
                <td className="px-2 py-1 text-right">
                  <MenuAccionesVenta
                    etiqueta={`venta #${numeroPedido(venta)}`}
                    puedeAnular={venta.estado === "DESPACHADA"}
                    reimprimiendo={reimprimirM.isPending}
                    textoReimprimir={reimprimirLabel(venta.id)}
                    onDetalle={() => setSelectedVentaId(venta.id)}
                    onReimprimir={() => reimprimirM.mutate(venta.id)}
                    onAnular={() => abrirAnulacion(venta.id)}
                  />
                </td>
              </tr>
            ))}
            {!ventas.length && (
              <tr>
                <td colSpan={9}>{emptyVentas}</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      </>
      )}

      {selectedVentaId && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="card max-h-[92vh] w-full max-w-3xl overflow-y-auto p-5">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Detalle de la venta {selectedVenta ? numeroPedido(selectedVenta) : "-"}</h2>
                {selectedVenta && <p className="text-sm text-pos-muted">{fechaHora(selectedVenta.fecha)}</p>}
              </div>
              <button aria-label="Cerrar" className="btn-ghost p-1" onClick={() => setSelectedVentaId(null)}>
                <X size={18} />
              </button>
            </div>

            {detalleQ.isLoading && <LoadingState label="Cargando detalle…" rows={4} />}
            {detalleQ.isError && <ErrorState error={detalleQ.error} />}
            {detalleQ.data && <DetalleVentaPanel detalle={detalleQ.data} />}
          </div>
        </div>
      )}

      {confirmAnularId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-md p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Anular venta {numeroPedido((listQ.data?.content || []).find((v) => v.id === confirmAnularId) ?? {})}</h3>
              <button aria-label="Cerrar" className="btn-ghost p-1" onClick={() => { setConfirmAnularId(null); setMotivoAnulacion(""); }}>
                <X size={18} />
              </button>
            </div>
            <p className="mt-2 text-sm text-pos-muted">La venta quedará anulada, se ajustará el turno y se devolverá inventario.</p>
            <label className="label mt-4">
              Motivo de anulación
              <textarea
                className="input mt-1 min-h-[110px]"
                value={motivoAnulacion}
                onChange={(e) => setMotivoAnulacion(e.target.value.slice(0, 255))}
                placeholder="Escribe por que se anula la venta"
                maxLength={255}
                aria-describedby="anular-motivo-error"
              />
              <FieldError id="anular-motivo-error" message={getFieldError(anularM.error, "motivo")} />
            </label>
            <div className="mt-4 flex gap-2">
              <button
                className="btn-ghost flex-1"
                onClick={() => {
                  setConfirmAnularId(null);
                  setMotivoAnulacion("");
                }}
              >
                Cancelar
              </button>
              <button
                className="btn-danger flex-1"
                disabled={!motivoAnulacion.trim() || anularM.isPending}
                onClick={() => anularM.mutate({ id: confirmAnularId, motivo: motivoAnulacion.trim() })}
              >
                {anularM.isPending ? "Anulando…" : "Confirmar anulación"}
              </button>
            </div>
            {anularM.isError && <ErrorState className="mt-3" message={getErrorMessageExcept(anularM.error, ["motivo"])} />}
          </div>
        </div>
      )}
    </div>
  );
}

function DetalleVentaPanel({ detalle }: { detalle: VentaDetalle }) {
  const [abonos, setAbonos] = useState<Array<any> | null>(null);
  const [loadingAbonos, setLoadingAbonos] = useState(false);
  const [abonosError, setAbonosError] = useState<unknown>(null);

  async function cargarAbonos() {
    if (!detalle.clienteId) return;
    try {
      setLoadingAbonos(true);
      setAbonosError(null);
      const d = await posApi.getClienteById(detalle.clienteId);
      setAbonos(d.abonos || []);
    } catch (err) {
      setAbonos(null);
      setAbonosError(err);
    } finally {
      setLoadingAbonos(false);
    }
  }

  useEffect(() => {
    if (detalle.condicionPago === "FIADO" && detalle.clienteId) {
      cargarAbonos();
    } else {
      setAbonos(null);
    }
  }, [detalle.condicionPago, detalle.clienteId]);

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-xl border border-pos-border p-4 text-sm">
          <h3 className="mb-3 font-semibold">Resumen</h3>
          <div className="space-y-2">
            <p><span className="text-pos-muted">Tipo:</span> {tipoVentaLabel(detalle)}</p>
            <p><span className="text-pos-muted">Estado:</span> {detalle.estado}</p>
            {hasText(detalle.clienteNombre) && <p><span className="text-pos-muted">Cliente:</span> {detalle.clienteNombre}</p>}
            <EtiquetaMesero venta={detalle} className="text-sm" />
            {hasText(detalle.telefono) && <p><span className="text-pos-muted">Teléfono:</span> {detalle.telefono}</p>}
            {hasText(detalle.direccion) && <p><span className="text-pos-muted">Dirección:</span> {detalle.direccion}</p>}
            <p><span className="text-pos-muted">Fecha de venta:</span> {fechaHora(detalle.fecha)}</p>
          </div>
        </div>

        <div className="rounded-xl border border-pos-border p-4 text-sm">
          <h3 className="mb-3 font-semibold">Pago</h3>
          <div className="space-y-2">
            <p><span className="text-pos-muted">Forma de pago:</span> {ETIQUETA_METODO[metodoPagoVenta(detalle)]}</p>
            {hasPositiveNumber(detalle.pagoEfectivo) && <p><span className="text-pos-muted">Pago efectivo:</span> {money.format(detalle.pagoEfectivo)}</p>}
            {hasPositiveNumber(detalle.pagoTransferencia) && <p><span className="text-pos-muted">Pago transferencia:</span> {money.format(detalle.pagoTransferencia)}</p>}
            {hasPositiveNumber(detalle.valorDomicilio) && <p><span className="text-pos-muted">Valor domicilio:</span> {money.format(detalle.valorDomicilio ?? 0)}</p>}
            {hasPositiveNumber(detalle.descuentoPorcentaje) && <p><span className="text-pos-muted">Descuento %:</span> {detalle.descuentoPorcentaje}%</p>}
            {hasPositiveNumber(detalle.descuentoValor) && <p><span className="text-pos-muted">Descuento valor:</span> {money.format(detalle.descuentoValor ?? 0)}</p>}
            <p className="font-semibold"><span className="text-pos-muted font-normal">Total:</span> {money.format(detalle.total)}</p>
            {detalle.condicionPago === "FIADO" && (
              <>
                <p><span className="text-pos-muted">Condición:</span> <span className="font-semibold text-pos-danger">Fiado</span></p>
                <p><span className="text-pos-muted">Saldo pendiente:</span> <span className="font-semibold">{money.format(detalle.saldoPendiente ?? 0)}</span></p>
                <div className="mt-2 space-y-2 text-sm">
                  {loadingAbonos && <p className="text-sm text-pos-muted">Cargando abonos…</p>}
                  {!loadingAbonos && !!abonosError && <ErrorState error={abonosError} />}
                  {!loadingAbonos && abonos && abonos.length > 0 && (
                    <div className="rounded-lg border border-pos-border bg-pos-accentSoft p-3">
                      <p className="mb-2 text-sm font-semibold">Historial de abonos</p>
                      <div className="space-y-2 divide-y divide-pos-border">
                        {abonos.map((a) => (
                          <div key={a.id} className="pt-2 first:pt-0 text-sm">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <p className="font-semibold">{money.format(a.monto)}</p>
                                <p className="text-xs text-pos-muted">{new Date(a.fecha).toLocaleString()}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-xs text-pos-muted">{a.formaPago}</p>
                                <p className="text-xs text-pos-muted">Usuario: {a.usuario}</p>
                                {a.observacion && <p className="text-xs italic text-pos-muted">{a.observacion}</p>}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {!loadingAbonos && abonos && abonos.length === 0 && (
                    <p className="text-sm text-pos-muted">No hay abonos registrados para este cliente.</p>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-pos-border p-4">
        <h3 className="mb-3 font-semibold">Productos</h3>
        <div className="grid gap-3">
          {detalle.detalles.map((item, index) => (
            <div key={`${item.productoId || index}-${index}`} className="rounded-xl border border-pos-border/70 bg-pos-bg p-3 text-sm">
              <div className="flex flex-col gap-1 md:flex-row md:items-center md:justify-between">
                <p className="font-semibold">{item.productoNombre}</p>
                <p className="font-semibold">{money.format(item.subtotal)}</p>
              </div>
              <p className="text-pos-muted">
                {item.cantidad} x {money.format(item.precioUnitario)}
              </p>
              {hasText(item.observacion) && <p className="mt-1"><span className="text-pos-muted">Observación:</span> {item.observacion}</p>}
            </div>
          ))}
          {!detalle.detalles.length && <p className="text-sm text-pos-muted">Esta venta no tiene items registrados.</p>}
        </div>
      </div>

      {detalle.estado === "ANULADA" && (
        <div className="rounded-xl border border-pos-danger/30 bg-pos-dangerSoft p-4 text-sm text-pos-danger">
          <h3 className="mb-3 font-semibold">Datos de anulación</h3>
          <div className="space-y-2">
            {detalle.fechaAnulacion && <p><span className="text-pos-danger/80">Hora de anulación:</span> {fechaHora(detalle.fechaAnulacion)}</p>}
            {hasText(detalle.motivoAnulacion) && <p><span className="text-pos-danger/80">Motivo:</span> {detalle.motivoAnulacion}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
