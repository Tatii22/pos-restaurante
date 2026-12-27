import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Ban, Printer } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { ErrorState, LoadingState } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import type { Venta, VentaDetalle } from "../../shared/types";
import { ETIQUETA_METODO, fechaHoraCorta, metodoPagoVenta, money, numeroPedido } from "../../shared/utils";
import { Atendio } from "./Atendio";
import { ETIQUETA_ESTADO, estadoClass, noSuma, tipoVentaLabel } from "./ventaHistorial";

type Props = {
  venta: Venta;
  reimprimiendo: boolean;
  /** Resultado de reimprimir esta venta: se muestra junto al botón. */
  avisoImpresion: string | null;
  errorImpresion: unknown;
  onClose: () => void;
  onReimprimir: () => void;
  onAnular: () => void;
};

/** Detalle de una venta, en el orden de la factura: productos, total y pago. */
export function ModalDetalleVenta({ venta, reimprimiendo, avisoImpresion, errorImpresion, onClose, onReimprimir, onAnular }: Props) {
  const detalleQ = useQuery({
    queryKey: ["historial-turno-venta-detalle", venta.id],
    queryFn: () => posApi.getVentaById(venta.id)
  });

  return (
    <ModalBase titulo={`Venta #${numeroPedido(venta)}`} idTitulo="titulo-detalle-venta" onClose={onClose} ancho="max-w-lg" conBotonCerrar>
      <p className="flex flex-wrap items-center gap-2 text-sm text-pos-text/80">
        <span className="tabular-nums">{fechaHoraCorta(venta.fecha)}</span>
        <span>· {tipoVentaLabel(venta)}</span>
        <span className={estadoClass(venta.estado)}>{ETIQUETA_ESTADO[venta.estado]}</span>
      </p>

      {detalleQ.isLoading && <LoadingState className="mt-4" label="Cargando detalle…" rows={4} />}
      {detalleQ.isError && (
        <div className="mt-4 space-y-2">
          <ErrorState error={detalleQ.error} />
          <button type="button" className="btn-ghost min-h-11 w-full" onClick={() => detalleQ.refetch()} disabled={detalleQ.isFetching}>
            {detalleQ.isFetching ? "Cargando…" : "Reintentar"}
          </button>
        </div>
      )}
      {detalleQ.data && <Detalle detalle={detalleQ.data} />}

      {avisoImpresion && (
        <p role="status" className="mt-4 animate-entrar rounded-xl bg-pos-accentSoft p-3 text-sm font-semibold text-pos-forest">
          {avisoImpresion}
        </p>
      )}
      {!!errorImpresion && <ErrorState className="mt-4" error={errorImpresion} />}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
        <button type="button" className="btn-primary min-h-11 sm:flex-1" onClick={onReimprimir} disabled={reimprimiendo}>
          <Printer size={18} aria-hidden="true" />
          {reimprimiendo ? "Reimprimiendo…" : "Reimprimir factura"}
        </button>
        {venta.estado === "DESPACHADA" && (
          <button type="button" className="btn min-h-11 border border-pos-danger text-pos-danger hover:bg-pos-dangerSoft sm:flex-1" onClick={onAnular}>
            <Ban size={18} aria-hidden="true" />
            Anular venta
          </button>
        )}
      </div>
    </ModalBase>
  );
}

function Fila({ etiqueta, children, className = "" }: { etiqueta: string; children: ReactNode; className?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="shrink-0 text-pos-text/80">{etiqueta}</dt>
      <dd className={`min-w-0 break-words text-right tabular-nums ${className}`}>{children}</dd>
    </div>
  );
}

function Detalle({ detalle }: { detalle: VentaDetalle }) {
  const fiado = detalle.condicionPago === "FIADO";
  const domicilio = Number(detalle.valorDomicilio ?? 0);
  const descuentoValor = Number(detalle.descuentoValor ?? 0);
  const descuentoPorcentaje = Number(detalle.descuentoPorcentaje ?? 0);
  const efectivo = Number(detalle.pagoEfectivo ?? 0);
  const transferencia = Number(detalle.pagoTransferencia ?? 0);

  return (
    <div className="mt-4 animate-aparecer space-y-4 text-sm">
      {detalle.estado === "ANULADA" && (
        <div className="rounded-xl bg-pos-dangerSoft p-3 text-pos-danger">
          <p className="font-semibold">Anulada{detalle.fechaAnulacion && ` el ${fechaHoraCorta(detalle.fechaAnulacion)}`}</p>
          {detalle.motivoAnulacion?.trim() && <p className="break-words">Motivo: {detalle.motivoAnulacion}</p>}
        </div>
      )}

      <dl className="space-y-1.5">
        {detalle.clienteNombre?.trim() && <Fila etiqueta="Cliente">{detalle.clienteNombre}</Fila>}
        {detalle.telefono?.trim() && <Fila etiqueta="Teléfono">{detalle.telefono}</Fila>}
        {detalle.direccion?.trim() && <Fila etiqueta="Dirección">{detalle.direccion}</Fila>}
        <Fila etiqueta="Atendió">
          <Atendio venta={detalle} />
        </Fila>
      </dl>

      <section>
        <h3 className="font-semibold">Productos</h3>
        {detalle.detalles.length === 0 && <p className="mt-1 text-pos-text/80">Esta venta no tiene productos registrados.</p>}
        <ul className="mt-1 divide-y divide-pos-border border-y border-pos-border">
          {detalle.detalles.map((item, index) => (
            <li key={`${item.productoId || index}-${index}`} className="flex items-start gap-3 py-2">
              <span className="w-8 shrink-0 font-semibold tabular-nums text-pos-forest">{item.cantidad}×</span>
              <div className="min-w-0 flex-1 break-words">
                <p className="font-medium">{item.productoNombre}</p>
                {item.cantidad > 1 && <p className="text-xs tabular-nums text-pos-text/80">{money.format(item.precioUnitario)} c/u</p>}
                {item.observacion?.trim() && <p className="text-xs text-pos-text/80">Nota: {item.observacion}</p>}
              </div>
              <span className="shrink-0 font-semibold tabular-nums">{money.format(item.subtotal)}</span>
            </li>
          ))}
        </ul>
      </section>

      <dl className="space-y-1.5">
        {domicilio > 0 && <Fila etiqueta="Domicilio">{money.format(domicilio)}</Fila>}
        {descuentoPorcentaje > 0 && <Fila etiqueta="Descuento (%)">{descuentoPorcentaje}%</Fila>}
        {descuentoValor > 0 && <Fila etiqueta="Descuento">{money.format(descuentoValor)}</Fila>}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-base font-semibold">Total</dt>
          <dd className={`text-xl font-bold tabular-nums ${noSuma(detalle) ? "text-pos-text/80 line-through" : "text-pos-forest"}`}>
            {money.format(detalle.total)}
          </dd>
        </div>
        <Fila etiqueta="Forma de pago" className={fiado ? "font-semibold text-pos-danger" : "font-semibold"}>
          {ETIQUETA_METODO[metodoPagoVenta(detalle)]}
        </Fila>
        {efectivo > 0 && <Fila etiqueta="Pagó en efectivo">{money.format(efectivo)}</Fila>}
        {transferencia > 0 && <Fila etiqueta="Pagó por transferencia">{money.format(transferencia)}</Fila>}
        {fiado && (
          <Fila etiqueta="Saldo pendiente" className="font-semibold text-pos-danger">
            {money.format(detalle.saldoPendiente ?? 0)}
          </Fila>
        )}
      </dl>

      {fiado && !!detalle.clienteId && <AbonosCliente clienteId={detalle.clienteId} />}
    </div>
  );
}

function AbonosCliente({ clienteId }: { clienteId: number }) {
  const clienteQ = useQuery({ queryKey: ["historial-abonos-cliente", clienteId], queryFn: () => posApi.getClienteById(clienteId) });
  const abonos = clienteQ.data?.abonos ?? [];

  return (
    <section>
      <h3 className="font-semibold">Abonos del cliente</h3>
      {clienteQ.isLoading && <LoadingState className="mt-2" label="Cargando abonos…" rows={2} />}
      {clienteQ.isError && <ErrorState className="mt-2" error={clienteQ.error} />}
      {clienteQ.isSuccess && abonos.length === 0 && <p className="mt-1 text-pos-text/80">Este cliente aún no ha hecho abonos.</p>}
      {abonos.length > 0 && (
        <ul className="mt-1 divide-y divide-pos-border border-y border-pos-border">
          {abonos.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0 break-words">
                <p className="tabular-nums">
                  {fechaHoraCorta(a.fecha)} · {ETIQUETA_METODO[a.formaPago]}
                </p>
                <p className="text-xs text-pos-text/80">Recibió: {a.usuario}</p>
                {a.observacion && <p className="text-xs text-pos-text/80">{a.observacion}</p>}
              </div>
              <span className="shrink-0 font-semibold tabular-nums">{money.format(a.monto)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
