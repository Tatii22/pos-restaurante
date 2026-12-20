import { ShoppingCart, Trash2 } from "lucide-react";
import { EmptyState } from "../../shared/EstadosVista";
import { money } from "../../shared/utils";
import { cleanText, type CartItem } from "./tipos";

type Props = {
  cart: CartItem[];
  onRemove: (itemId: number) => void;
  onObservacionChange: (itemId: number, observacion: string) => void;
};

export function CarritoLista({ cart, onRemove, onObservacionChange }: Props) {
  return (
    <div className="max-h-72 space-y-2 overflow-auto pr-1">
      {cart.length === 0 && (
        <EmptyState icon={ShoppingCart} message="El pedido está vacío. Toca un producto para agregarlo." className="py-4" />
      )}
      {cart.map((item) => (
        <div key={item.id} className="rounded-xl border border-pos-border p-2">
          <div className="flex items-center justify-between">
            <p className="font-medium">{item.nombre}</p>
            <div className="flex items-center gap-1">
              <p className="text-sm">{money.format(item.precio * item.cantidad)}</p>
              <button
                className="btn-ghost inline-flex h-8 w-8 items-center justify-center p-0 text-pos-danger hover:bg-pos-dangerSoft"
                onClick={() => onRemove(item.id)}
                title="Quitar producto"
                aria-label="Quitar producto"
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
          <p className="text-xs text-pos-muted">
            {item.cantidad} x {money.format(item.precio)}
          </p>
          <input
            className="input mt-2"
            placeholder="Observacion"
            value={item.observacion}
            onChange={(e) => onObservacionChange(item.id, cleanText(e.target.value, 120))}
            maxLength={120}
          />
        </div>
      ))}
    </div>
  );
}
