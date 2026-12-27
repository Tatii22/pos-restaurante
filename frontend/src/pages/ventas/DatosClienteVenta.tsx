import { FieldError } from "../../shared/EstadosVista";
import { formatCurrencyInput, getFieldError } from "../../shared/utils";
import { handleCurrencyChange } from "./tipos";
import type { DatosClienteVentaState } from "./useDatosClienteVenta";

type Props = {
  datos: DatosClienteVentaState;
  esDomi: boolean;
  valorDomicilioValido: boolean;
  error: unknown;
};

/** Nombre (con sugerencias) y, para DOMI, teléfono, dirección y valor del domicilio. */
export function DatosClienteVenta({ datos, esDomi, valorDomicilioValido, error }: Props) {
  const {
    clienteNombre,
    setClienteNombre,
    telefono,
    setTelefono,
    direccion,
    setDireccion,
    valorDomicilio,
    setValorDomicilio,
    setNombreEditadoManual,
    setDireccionEditadaManual,
    clienteResuelto,
    setClienteResuelto,
    nameSuggestions,
    showNameSuggestions,
    setShowNameSuggestions,
    handleNombreChange,
    handleTelefonoChange,
    handleDireccionChange,
    seleccionarSugerenciaNombre,
    mountedRef,
  } = datos;

  return (
    <div className="mb-3 grid grid-cols-1 gap-2">
      {/* Nombre con autocomplete dropdown (en modo fiado lo reemplaza ClienteFiado) */}
      <div className="relative">
        <label className="label">
          Nombre {esDomi ? "(para domicilio)" : "(opcional)"}
          <input
            className="input mt-1 min-h-11"
            value={clienteNombre}
            onChange={(e) => handleNombreChange(e.target.value)}
            onFocus={() => setShowNameSuggestions(true)}
            onBlur={() => setTimeout(() => { if (mountedRef.current) setShowNameSuggestions(false); }, 180)}
            placeholder="Ej: Juan Perez"
            maxLength={60}
            aria-describedby="venta-nombre-error"
          />
          <FieldError id="venta-nombre-error" message={getFieldError(error, "clienteNombre")} />
        </label>

        {/* Dropdown de sugerencias (máx 5) - solo asistencia, no reemplaza inputs */}
        {showNameSuggestions && nameSuggestions.length > 0 && (
          <div className="absolute z-10 mt-1 w-full rounded-md border border-pos-border bg-pos-card shadow-lg max-h-44 overflow-auto text-sm">
            {nameSuggestions.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => seleccionarSugerenciaNombre(c)}
                className="w-full px-3 py-1.5 text-left hover:bg-pos-infoSoft focus:bg-pos-infoSoft"
              >
                <div className="font-medium text-pos-text">{c.nombre}</div>
                <div className="text-[10px] text-pos-muted flex items-center gap-x-2">
                  <span>{c.telefono}</span>
                  {c.direccionPredeterminada && <span className="truncate max-w-[140px]">{c.direccionPredeterminada}</span>}
                  {c.tieneDeuda && <span className="text-pos-danger font-medium">Debe ${c.deudaActual.toLocaleString("es-CO")}</span>}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Teléfono y Dirección SIEMPRE visibles y editables para DOMI */}
      {esDomi && (
        <>
           <label className="label">
             Teléfono
             <div className="flex gap-2 items-center">
               <input
                 className="input mt-1 flex-1"
                 value={telefono}
                 onChange={(e) => handleTelefonoChange(e.target.value)}
                 placeholder="Ej: 3001234567"
                 inputMode="numeric"
                 maxLength={15}
                  readOnly={esDomi && clienteResuelto} // Bloquear teléfono solo después de resolver un cliente por autocompletado
               />
                {esDomi && clienteResuelto && (
                  <button
                    type="button"
                    onClick={() => {
                      setTelefono("");
                      setClienteNombre("");
                      setDireccion("");
                      setNombreEditadoManual(false);
                      setDireccionEditadaManual(false);
                      setClienteResuelto(false);
                      setShowNameSuggestions(false);
                    }}
                    className="text-xs px-2 py-1 mt-1 bg-pos-border hover:opacity-80 rounded text-pos-text"
                  >
                    Cambiar cliente
                  </button>
               )}
             </div>
             <FieldError id="venta-telefono-error" message={getFieldError(error, "telefono")} />
           </label>

          <label className="label">
            Dirección (editable)
            <input
              className="input mt-1"
              value={direccion}
              onChange={(e) => handleDireccionChange(e.target.value)}
              placeholder="Ej: Calle 10 # 15-20"
              maxLength={120}
              aria-describedby="venta-direccion-error"
            />
            <FieldError id="venta-direccion-error" message={getFieldError(error, "direccion")} />
          </label>

          <label className="label">
            Valor domicilio
            <input
              className="input mt-1"
              value={formatCurrencyInput(valorDomicilio)}
              onChange={(e) => handleCurrencyChange(e.target.value, setValorDomicilio)}
              inputMode="numeric"
              maxLength={9}
            />
            <FieldError
              id="venta-domicilio-error"
              message={!valorDomicilioValido ? "Ingresa un valor de domicilio válido." : getFieldError(error, "valorDomicilio")}
            />
          </label>
        </>
      )}
    </div>
  );
}
