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
    <div className="space-y-2">
      {cart.length === 0 && (
        <EmptyState icon={ShoppingCart} message="El pedido está vacío. Toca un producto para agregarlo." className="py-4" />
      )}
      {cart.map((item) => (
        <div key={item.id} className="animate-entrar rounded-xl border border-pos-border p-2">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 pt-1 font-medium">{item.nombre}</p>
            <div className="flex shrink-0 items-center gap-1">
              <p className="whitespace-nowrap text-sm tabular-nums">{money.format(item.precio * item.cantidad)}</p>
              <button
                className="btn-ghost h-11 w-11 p-0 text-pos-danger hover:bg-pos-dangerSoft"
                onClick={() => onRemove(item.id)}
                title="Quitar producto"
                aria-label={`Quitar ${item.nombre}`}
              >
                <Trash2 size={18} />
              </button>
            </div>
          </div>
          <p className="text-xs tabular-nums text-pos-text/80">
            {/* key: el número se resalta cada vez que cambia */}
            <span key={item.cantidad} className="inline-block animate-resaltar font-semibold">
              {item.cantidad}
            </span>{" "}
            x {money.format(item.precio)}
          </p>
          <input
            className="input mt-2 min-h-11 lg:min-h-0"
            placeholder="Observación"
            aria-label={`Observación de ${item.nombre}`}
            value={item.observacion}
            onChange={(e) => onObservacionChange(item.id, cleanText(e.target.value, 120))}
            maxLength={120}
          />
        </div>
      ))}
    </div>
  );
}
