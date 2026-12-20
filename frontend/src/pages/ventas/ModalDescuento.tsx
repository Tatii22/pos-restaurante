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
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="card w-full max-w-md p-5">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="font-semibold">Seleccionar descuento</h4>
          <button aria-label="Cerrar"
            className="btn-ghost p-1"
            onClick={() => {
              setDescuento(0);
              setDescuentoInput("0");
              onClose();
            }}
          >
            <X size={18} />
          </button>
        </div>
        <div className="grid grid-cols-5 gap-2">
          {Array.from({ length: 10 }, (_, i) => (i + 1) * 10).map((v) => (
            <button
              key={v}
              className={descuento === v ? "btn-soft border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost"}
              onClick={() => {
                setDescuento(v);
                setDescuentoInput(String(v));
              }}
            >
              {v}%
            </button>
          ))}
        </div>
        <label className="label mt-3">
          Porcentaje manual
          <input
            className="input mt-1"
            value={descuentoInput}
            onChange={(e) => setDescuentoInput(cleanDigits(e.target.value, 3))}
            inputMode="numeric"
            maxLength={3}
          />
        </label>
        <div className="mt-3 flex gap-2">
          <button
            className="btn-ghost flex-1"
            onClick={() => {
              setDescuento(0);
              setDescuentoInput("0");
              onClose();
            }}
          >
            Cancelar
          </button>
          <button
            className="btn-primary flex-1"
            onClick={() => {
              const value = Math.min(100, Math.max(0, Number(descuentoInput || 0)));
              setDescuento(value);
              onClose();
            }}
          >
            Aplicar
          </button>
        </div>
      </div>
    </div>
  );
}
