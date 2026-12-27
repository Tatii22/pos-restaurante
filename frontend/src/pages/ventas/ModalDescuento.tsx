import { useCallback, useEffect } from "react";
import { X } from "lucide-react";
import { cleanDigits } from "./tipos";

type Props = {
  descuento: number;
  setDescuento: (value: number) => void;
  descuentoInput: string;
  setDescuentoInput: (value: string) => void;
  onClose: () => void;
};

export function ModalDescuento({ descuento, setDescuento, descuentoInput, setDescuentoInput, onClose }: Props) {
  /** Cierra sin tocar el descuento que ya estaba aplicado. */
  const cancelar = useCallback(() => {
    setDescuentoInput(String(descuento));
    onClose();
  }, [descuento, setDescuentoInput, onClose]);

  function aplicar(value: number) {
    setDescuento(value);
    setDescuentoInput(String(value));
    onClose();
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") cancelar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cancelar]);

  return (
    <div
      className="fixed inset-0 z-50 flex animate-aparecer items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-descuento"
    >
      <div className="card w-full max-w-md animate-entrar p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="titulo-descuento" className="text-lg font-semibold text-pos-forest">
            Seleccionar descuento
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            className="btn-ghost h-11 w-11 p-0"
            onClick={cancelar}
          >
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map((v) => (
            <button
              key={v}
              aria-pressed={Number(descuentoInput) === v}
              className={`min-h-11 px-2 ${Number(descuentoInput) === v ? "btn-soft border border-pos-forest text-pos-forest" : "btn-ghost"}`}
              onClick={() => setDescuentoInput(String(v))}
            >
              {v}%
            </button>
          ))}
        </div>
        <label className="label mt-3">
          Porcentaje manual
          <input
            autoFocus
            className="input mt-1"
            value={descuentoInput}
            onChange={(e) => setDescuentoInput(cleanDigits(e.target.value, 3))}
            inputMode="numeric"
            maxLength={3}
          />
        </label>
        {descuento > 0 && (
          <button type="button" className="btn-ghost mt-3 min-h-11 w-full text-pos-danger" onClick={() => aplicar(0)}>
            Quitar descuento
          </button>
        )}
        <div className="mt-3 flex gap-2">
          <button
            className="btn-ghost min-h-11 flex-1"
            onClick={cancelar}
          >
            Cancelar
          </button>
          <button
            className="btn-primary min-h-11 flex-1"
            onClick={() => aplicar(Math.min(100, Math.max(0, Number(descuentoInput || 0))))}
          >
            Aplicar
          </button>
        </div>
      </div>
    </div>
  );
}
