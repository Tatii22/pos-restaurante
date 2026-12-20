import { useEffect, useMemo, useState } from "react";
import { Eye, Filter, Printer, ReceiptText, Search, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { EtiquetaMesero } from "./meseros/EtiquetaMesero";
import type { Venta, VentaDetalle } from "../shared/types";
import { useTurnoStore } from "../shared/store/turnoStore";
import { getErrorMessageExcept, getFieldError, money } from "../shared/utils";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../shared/EstadosVista";

type FiltroTipo = "ALL" | "LOCAL" | "DOMICILIO" | "PARA_LLEVAR";
type FiltroEstado = "ALL" | "EN_PROCESO" | "DESPACHADA" | "CANCELADA" | "ANULADA";
type FiltroPago = "ALL" | "EFECTIVO" | "TRANSFERENCIA" | "MIXTO";

function tipoVentaLabel(venta: Venta): string {
  if (venta.tipoVenta === "LOCAL" && venta.paraLlevar) return "PARA LLEVAR";
  if (venta.tipoVenta === "DOMICILIO") return "DOMICILIO";
  return "LOCAL";
}

function estadoClass(estado: Venta["estado"]): string {
  if (estado === "DESPACHADA") return "badge-success";
  if (estado === "ANULADA") return "badge-danger";
  if (estado === "CANCELADA") return "badge-neutral";
  return "badge-warning";
}

function pagoLabel(venta: Pick<Venta, "formaPago" | "pagoEfectivo" | "pagoTransferencia" | "condicionPago">): string {
  // Mostrar FIADO con prioridad si la condicionPago o la formaPago lo indican
  if (venta.condicionPago === "FIADO" || venta.formaPago === "FIADO") return "FIADO";

  const pagoEfectivo = Number(venta.pagoEfectivo ?? 0);
  const pagoTransferencia = Number(venta.pagoTransferencia ?? 0);

  if (pagoEfectivo > 0 && pagoTransferencia > 0) return "MIXTO";
  if (pagoTransferencia > 0) return "TRANSFERENCIA";
  if (pagoEfectivo > 0) return "EFECTIVO";
  return venta.formaPago === "TRANSFERENCIA" ? "TRANSFERENCIA" : "EFECTIVO";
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
    venta.id,
    venta.clienteNombre || "",
    venta.telefono || "",
    venta.estado,
    pagoLabel(venta),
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

  const numeracionTurno = useMemo(() => {
    const ventasDelTurno = [...(listQ.data?.content || [])]
      .filter((venta) => venta.estado !== "EN_PROCESO")
      .sort((a, b) => {
        const fechaA = new Date(a.fecha).getTime();
        const fechaB = new Date(b.fecha).getTime();
        if (fechaA !== fechaB) return fechaA - fechaB;
        return a.id - b.id;
      });

    return new Map(ventasDelTurno.map((venta, index) => [venta.id, index + 1]));
  }, [listQ.data?.content]);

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
      .filter((venta) => (filtroPago === "ALL" ? true : pagoLabel(venta) === filtroPago));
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
            <h1 className="text-xl font-semibold">Historial de Ventas del Turno</h1>
            <p className="text-sm text-pos-muted">Turno #{turno.numeroTurno ?? turno.id}. Total Ventas: <span className="font-semibold text-pos-text">{ventas.length}</span></p>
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
              placeholder="ID, cliente, telefono..."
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
                <div>
                  <p className="font-semibold">Venta {numeracionTurno.get(venta.id) || "-"} {venta.clienteNombre || "-"}</p>
                  <p className="text-xs text-pos-muted">{fechaHora(venta.fecha)}</p>
                  <EtiquetaMesero venta={venta} />
                </div>
                <span className={`${estadoClass(venta.estado)} font-semibold`}>{venta.estado}</span>
              </div>
              <div className="mt-2 space-y-1 text-sm">
                <p><span className="text-pos-muted">Tipo:</span> {tipoVentaLabel(venta)}</p>
                <p><span className="text-pos-muted">Pago:</span> {pagoLabel(venta)}</p>
                <p><span className="text-pos-muted">Total:</span> {money.format(venta.total)}</p>
              </div>
              <div className="mt-3 flex gap-2">
                <button className="rounded-lg border border-pos-border px-2 py-1 text-xs font-medium text-pos-text hover:bg-pos-bg" onClick={() => setSelectedVentaId(venta.id)}>
                  Ver detalle
                </button>
                {venta.estado === "DESPACHADA" && (
                  <button
                    className="btn-danger rounded-lg px-2 py-1 text-xs"
                    onClick={() => abrirAnulacion(venta.id)}
                  >
                    Anular
                  </button>
                )}
                <button
                  className="rounded-lg border border-pos-border px-2 py-1 text-xs font-medium text-pos-text hover:bg-pos-bg"
                  disabled={reimprimirM.isPending}
                  onClick={() => reimprimirM.mutate(venta.id)}
                >
                  {reimprimirLabel(venta.id)}
                </button>
              </div>
            </div>
          ))}
          {!ventas.length && emptyVentas}
        </div>
      </section>

      <section className="card hidden overflow-x-auto md:block">
        <table className="w-full min-w-[860px] table-fixed text-sm">
          <thead>
            <tr className="border-b border-pos-border">
              <th className="w-16 p-3 text-left">N</th>
              <th className="w-36 p-3 text-left">Fecha</th>
              <th className="w-32 p-3 text-left">Cliente</th>
              <th className="w-28 p-3 text-left">Tipo</th>
              <th className="w-28 p-3 text-left">Estado</th>
              <th className="w-24 p-3 text-left">Pago</th>
              <th className="w-24 p-3 text-left">Total</th>
              <th className="w-28 p-3 text-left">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {ventas.map((venta) => (
              <tr key={venta.id} className="border-b border-pos-border/70">
                <td className="p-3 font-semibold">{numeracionTurno.get(venta.id) || "-"}</td>
                <td className="p-3">{fechaHora(venta.fecha)}</td>
                <td className="truncate p-3" title={venta.clienteNombre || "-"}>
                  {venta.clienteNombre || "-"}
                  <EtiquetaMesero venta={venta} className="mt-0.5 flex" />
                </td>
                <td className="p-3">{tipoVentaLabel(venta)}</td>
                <td className="p-3">
                  <span className={`${estadoClass(venta.estado)} font-semibold`}>{venta.estado}</span>
                </td>
                <td className="p-3">{pagoLabel(venta)}</td>
                <td className="p-3 font-semibold">{money.format(venta.total)}</td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-1">
                    <button
                      className="inline-flex items-center gap-1 rounded-lg border border-pos-border px-2 py-1 text-xs font-medium text-pos-text hover:bg-pos-bg"
                      onClick={() => setSelectedVentaId(venta.id)}
                    >
                      <Eye size={18} />
                      Detalle
                    </button>
                    {venta.estado === "DESPACHADA" && (
                      <button
                        className="btn-danger rounded-lg px-2 py-1 text-xs"
                        onClick={() => abrirAnulacion(venta.id)}
                      >
                        Anular
                      </button>
                    )}
                    <button
                      className="inline-flex items-center gap-1 rounded-lg border border-pos-border px-2 py-1 text-xs font-medium text-pos-text hover:bg-pos-bg"
                      disabled={reimprimirM.isPending}
                      onClick={() => reimprimirM.mutate(venta.id)}
                      title="Reimprimir factura"
                    >
                      <Printer size={18} />
                      {reimprimirLabel(venta.id)}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!ventas.length && (
              <tr>
                <td colSpan={8}>{emptyVentas}</td>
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
                <h2 className="text-xl font-semibold">Detalle de la venta {selectedVenta ? numeracionTurno.get(selectedVenta.id) || "-" : "-"}</h2>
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
              <h3 className="text-lg font-semibold">Anular venta {confirmAnularId !== null ? numeracionTurno.get(confirmAnularId) || "-" : "-"}</h3>
              <button aria-label="Cerrar" className="btn-ghost p-1" onClick={() => { setConfirmAnularId(null); setMotivoAnulacion(""); }}>
                <X size={18} />
              </button>
            </div>
            <p className="mt-2 text-sm text-pos-muted">La venta quedará anulada, se ajustará el turno y se devolverá inventario.</p>
            <label className="label mt-4">
              Motivo de anulacion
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
                {anularM.isPending ? "Anulando…" : "Confirmar anulacion"}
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
            {hasText(detalle.telefono) && <p><span className="text-pos-muted">Telefono:</span> {detalle.telefono}</p>}
            {hasText(detalle.direccion) && <p><span className="text-pos-muted">Direccion:</span> {detalle.direccion}</p>}
            <p><span className="text-pos-muted">Fecha de venta:</span> {fechaHora(detalle.fecha)}</p>
          </div>
        </div>

        <div className="rounded-xl border border-pos-border p-4 text-sm">
          <h3 className="mb-3 font-semibold">Pago</h3>
          <div className="space-y-2">
            <p><span className="text-pos-muted">Forma de pago:</span> {pagoLabel(detalle)}</p>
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
              {hasText(item.observacion) && <p className="mt-1"><span className="text-pos-muted">Observacion:</span> {item.observacion}</p>}
            </div>
          ))}
          {!detalle.detalles.length && <p className="text-sm text-pos-muted">Esta venta no tiene items registrados.</p>}
        </div>
      </div>

      {detalle.estado === "ANULADA" && (
        <div className="rounded-xl border border-pos-danger/30 bg-pos-dangerSoft p-4 text-sm text-pos-danger">
          <h3 className="mb-3 font-semibold">Datos de anulacion</h3>
          <div className="space-y-2">
            {detalle.fechaAnulacion && <p><span className="text-pos-danger/80">Hora de anulacion:</span> {fechaHora(detalle.fechaAnulacion)}</p>}
            {hasText(detalle.motivoAnulacion) && <p><span className="text-pos-danger/80">Motivo:</span> {detalle.motivoAnulacion}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
