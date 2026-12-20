import { Banknote } from "lucide-react";
import { FieldError } from "../../shared/EstadosVista";
import { getFieldError, money } from "../../shared/utils";
import type { Role, Venta } from "../../types";
import { cleanDigits } from "./estadoDomicilio";

type Props = {
  venta: Venta;
  role: Role | null;
  /** "panel": columna lateral de escritorio. "modal": ventana en pantallas pequeñas. */
  variante: "panel" | "modal";
  nuevoDomicilio: string;
  setNuevoDomicilio: (value: string) => void;
  valorDomicilioValido: boolean;
  onActualizarValor: () => void;
  guardandoValor: boolean;
  errorValor: unknown;
  onPasarAFiado: () => void;
  onImprimirCocina: () => void;
  imprimiendoCocina: boolean;
  onImprimirFactura: () => void;
  imprimiendoFactura: boolean;
  onDespachar: () => void;
  despachando: boolean;
  onCancelar: () => void;
  onAnular: () => void;
  cancelandoOAnulando: boolean;
};

/** Datos y acciones del domicilio seleccionado (valor, imprimir, despachar, fiado, cancelar, anular). */
export function GestionDomicilio({
  venta,
  role,
  variante,
  nuevoDomicilio,
  setNuevoDomicilio,
  valorDomicilioValido,
  onActualizarValor,
  guardandoValor,
  errorValor,
  onPasarAFiado,
  onImprimirCocina,
  imprimiendoCocina,
  onImprimirFactura,
  imprimiendoFactura,
  onDespachar,
  despachando,
  onCancelar,
  onAnular,
  cancelandoOAnulando,
}: Props) {
  const esModal = variante === "modal";

  const botonFiado = role === "DOMI" && venta.estado === "EN_PROCESO" && venta.condicionPago !== "FIADO" && (
    <button className="btn-ghost w-full text-pos-warning" onClick={onPasarAFiado}>
      <Banknote size={18} className="mr-1" /> Pasar a fiado
    </button>
  );

  const acciones = (
    <>
      <button
        className="btn-soft"
        disabled={imprimiendoCocina || imprimiendoFactura}
        onClick={onImprimirCocina}
      >
        {imprimiendoCocina ? "Imprimiendo cocina…" : "Imprimir Cocina"}
      </button>
      <button
        className="btn-soft"
        disabled={imprimiendoFactura || imprimiendoCocina}
        onClick={onImprimirFactura}
      >
        {imprimiendoFactura ? "Imprimiendo factura…" : "Imprimir Factura"}
      </button>
      {role === "CAJA" && (
        <button className="btn-primary" onClick={onDespachar} disabled={despachando}>
          {despachando ? "Despachando…" : "Despachar"}
        </button>
      )}
      <button
        className="btn-ghost bg-pos-warningSoft text-pos-warning hover:opacity-80"
        onClick={onCancelar}
        disabled={cancelandoOAnulando}
      >
        Cancelar
      </button>
    </>
  );

  const botonAnular = (
    <button className={esModal ? "btn-danger w-full" : "btn-danger"} onClick={onAnular} disabled={cancelandoOAnulando}>
      Anular
    </button>
  );

  return (
    <>
      <div className="space-y-1 text-sm break-words">
        <p><span className="text-pos-muted">Estado:</span> {venta.estado}</p>
        <p><span className="text-pos-muted">Cliente:</span> {venta.clienteNombre || "-"}</p>
        <p><span className="text-pos-muted">Direccion:</span> {venta.direccion || "-"}</p>
        <p><span className="text-pos-muted">Telefono:</span> {venta.telefono || "-"}</p>
        <p><span className="text-pos-muted">Total:</span> {money.format(venta.total)}</p>
      </div>

      {venta.estado === "EN_PROCESO" && (role === "CAJA" || role === "DOMI") && (
        <>
          <label className={esModal ? "label mt-4" : "label"}>
            Valor domicilio
            <div className="mt-1 flex gap-2">
              <input
                className="input"
                value={nuevoDomicilio}
                onChange={(e) => setNuevoDomicilio(cleanDigits(e.target.value, 9))}
                inputMode="numeric"
                maxLength={9}
                aria-describedby="domicilio-valor-error"
              />
              <button
                className="btn-soft"
                disabled={!valorDomicilioValido || guardandoValor}
                onClick={onActualizarValor}
              >
                {guardandoValor ? "Guardando…" : "Actualizar"}
              </button>
            </div>
            <FieldError
              id="domicilio-valor-error"
              message={!valorDomicilioValido ? "Ingresa un valor valido para domicilio." : getFieldError(errorValor, "valorDomicilio")}
            />
          </label>

          {esModal ? (
            <>
              {botonFiado}
              <div className="mt-4 grid gap-2">{acciones}</div>
            </>
          ) : (
            <div className="grid gap-2">
              {botonFiado}
              {acciones}
            </div>
          )}
        </>
      )}

      {venta.estado === "DESPACHADA" && role === "CAJA" && (esModal ? <div className="mt-4">{botonAnular}</div> : botonAnular)}
    </>
  );
}
