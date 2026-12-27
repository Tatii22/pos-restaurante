import { useState } from "react";
import { Banknote, ChefHat, MapPin, Phone, Printer, Truck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { ErrorState, FieldError, LoadingState } from "../../shared/EstadosVista";
import { ETIQUETA_METODO, fechaHoraCorta, formatCurrencyInput, getFieldError, metodoPagoVenta, money, parseCurrencyInput } from "../../shared/utils";
import type { Role, Venta } from "../../types";
import { ProductosVenta } from "../historial/ProductosVenta";
import { ETIQUETA_ESTADO, estadoClass, noSuma } from "../historial/ventaHistorial";

/** Detalle con productos; el cobro usa la misma consulta para mostrar el pedido. */
export function useDetalleDomicilio(ventaId: number | null) {
  return useQuery({
    queryKey: ["domicilio-detalle", ventaId],
    enabled: ventaId !== null,
    queryFn: () => posApi.getVentaById(ventaId as number)
  });
}

type Props = {
  venta: Venta;
  role: Role | null;
  /** Una acción sobre el pedido está en curso: se bloquean las demás. */
  ocupado: boolean;
  onActualizarValor: (valor: number) => void;
  guardandoValor: boolean;
  errorValor: unknown;
  onPasarAFiado: () => void;
  onImprimirCocina: () => void;
  imprimiendoCocina: boolean;
  onImprimirFactura: () => void;
  imprimiendoFactura: boolean;
  onDespachar: () => void;
  onCancelar: () => void;
  onAnular: () => void;
};

/** Datos y acciones del domicilio seleccionado (valor, imprimir, despachar, fiado, cancelar, anular). */
export function GestionDomicilio(props: Props) {
  const { venta, role, ocupado } = props;
  const detalleQ = useDetalleDomicilio(venta.id);
  const enProceso = venta.estado === "EN_PROCESO";
  const valorDomicilio = Number(venta.valorDomicilio ?? 0);

  return (
    <div className="space-y-4 text-sm">
      <p className="flex flex-wrap items-center gap-2 text-pos-text/80">
        <span className="tabular-nums">{fechaHoraCorta(venta.fecha)}</span>
        <span className={estadoClass(venta.estado)}>{ETIQUETA_ESTADO[venta.estado]}</span>
        {venta.condicionPago === "FIADO" && <span className="badge-danger">Fiado</span>}
      </p>

      <div>
        <p className="break-words text-base font-semibold">{venta.clienteNombre || "Cliente sin nombre"}</p>
        <p className="break-words">{venta.direccion || "Sin dirección"}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {venta.telefono && (
            <a className="btn-ghost min-h-11 px-2 tabular-nums" href={`tel:${venta.telefono}`} aria-label={`Llamar al ${venta.telefono}`}>
              <Phone size={18} aria-hidden="true" />
              {venta.telefono}
            </a>
          )}
          {venta.direccion && (
            <a
              className="btn-ghost min-h-11 px-2"
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venta.direccion)}`}
              target="_blank"
              rel="noreferrer"
            >
              <MapPin size={18} aria-hidden="true" />
              Ver en mapa
            </a>
          )}
        </div>
      </div>

      {detalleQ.isLoading && <LoadingState label="Cargando productos…" rows={2} />}
      {detalleQ.isError && <ErrorState message="No se pudieron cargar los productos de este pedido." />}
      {detalleQ.data && <ProductosVenta productos={detalleQ.data.detalles} />}

      <dl className="space-y-1.5">
        {valorDomicilio > 0 && (
          <div className="flex justify-between gap-4">
            <dt className="text-pos-text/80">Domicilio</dt>
            <dd className="tabular-nums">{money.format(valorDomicilio)}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="text-base font-semibold">Total</dt>
          <dd className={`text-2xl font-bold tabular-nums ${noSuma(venta) ? "text-pos-text/80 line-through" : "text-pos-forest"}`}>
            {money.format(venta.total)}
          </dd>
        </div>
        {venta.estado === "DESPACHADA" && (
          <div className="flex justify-between gap-4">
            <dt className="text-pos-text/80">Forma de pago</dt>
            <dd className="font-semibold">{ETIQUETA_METODO[metodoPagoVenta(venta)]}</dd>
          </div>
        )}
      </dl>

      {/* La key reinicia el campo si el valor cambia en el servidor */}
      {enProceso && <AccionesEnProceso key={`${venta.id}-${valorDomicilio}`} {...props} />}

      {venta.estado === "DESPACHADA" && role === "CAJA" && (
        <button
          type="button"
          className="btn min-h-11 w-full border border-pos-danger text-pos-danger hover:bg-pos-dangerSoft"
          onClick={props.onAnular}
          disabled={ocupado}
        >
          Anular venta
        </button>
      )}
    </div>
  );
}

function AccionesEnProceso({
  venta,
  role,
  ocupado,
  onActualizarValor,
  guardandoValor,
  errorValor,
  onPasarAFiado,
  onImprimirCocina,
  imprimiendoCocina,
  onImprimirFactura,
  imprimiendoFactura,
  onDespachar,
  onCancelar
}: Props) {
  const valorActual = Number(venta.valorDomicilio ?? 0);
  const [valor, setValor] = useState(formatCurrencyInput(valorActual));
  const sinGuardar = parseCurrencyInput(valor) !== valorActual;
  const errorCampo = getFieldError(errorValor, "valorDomicilio");
  const esFiado = venta.condicionPago === "FIADO";

  return (
    <div className="space-y-3">
      {role === "CAJA" && (
        <button type="button" className="btn-primary min-h-12 w-full text-base font-semibold" onClick={onDespachar} disabled={ocupado || sinGuardar}>
          <Truck size={18} aria-hidden="true" />
          {esFiado ? "Despachar fiado" : "Cobrar y despachar"}
        </button>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (sinGuardar && !ocupado) onActualizarValor(parseCurrencyInput(valor));
        }}
      >
        <label className="label" htmlFor="valor-domicilio">
          Valor del domicilio
        </label>
        <div className="flex gap-2">
          <input
            id="valor-domicilio"
            className="input min-h-11 min-w-0 tabular-nums"
            value={valor}
            onChange={(e) => setValor(formatCurrencyInput(e.target.value.replace(/\D/g, "").slice(0, 9)))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            aria-describedby="domicilio-valor-error domicilio-valor-ayuda"
          />
          <button type="submit" className="btn-soft min-h-11 shrink-0" aria-busy={guardandoValor} disabled={!sinGuardar || ocupado}>
            {guardandoValor ? "Guardando…" : "Guardar"}
          </button>
        </div>
        <FieldError id="domicilio-valor-error" message={errorCampo} />
        {sinGuardar && !guardandoValor && (
          <p id="domicilio-valor-ayuda" className="mt-1 text-sm font-semibold text-pos-text">
            Guarda el nuevo valor antes de continuar: cambia el total.
          </p>
        )}
      </form>

      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-soft min-h-11 px-2" onClick={onImprimirCocina} aria-busy={imprimiendoCocina} disabled={ocupado}>
          <ChefHat size={18} aria-hidden="true" />
          {imprimiendoCocina ? "Enviando…" : "Comanda"}
        </button>
        <button type="button" className="btn-soft min-h-11 px-2" onClick={onImprimirFactura} aria-busy={imprimiendoFactura} disabled={ocupado || sinGuardar}>
          <Printer size={18} aria-hidden="true" />
          {imprimiendoFactura ? "Enviando…" : "Factura"}
        </button>
      </div>
      {role === "DOMI" && !esFiado && (
        <button type="button" className="btn-ghost min-h-11 w-full" onClick={onPasarAFiado} disabled={ocupado || sinGuardar}>
          <Banknote size={18} aria-hidden="true" />
          Pasar a fiado
        </button>
      )}
      <button type="button" className="btn min-h-11 w-full text-pos-danger hover:bg-pos-dangerSoft" onClick={onCancelar} disabled={ocupado}>
        Cancelar pedido
      </button>
    </div>
  );
}
