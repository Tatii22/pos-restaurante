import { HandCoins, X } from "lucide-react";
import { money } from "../../shared/utils";
import type { Cliente } from "../../types";

type Props = {
  cliente: Cliente | null;
  onElegir: () => void;
  onSalir: () => void;
};

/** Cliente de la venta fiada. En modo fiado ocupa el lugar del nombre opcional. */
export function ClienteFiado({ cliente, onElegir, onSalir }: Props) {
  const deuda = cliente?.deudaTotal ?? 0;
  return (
    <div className="mb-3 flex items-center gap-1 rounded-xl border border-pos-warning/30 bg-pos-warningSoft py-1 pl-3 pr-1">
      <HandCoins size={18} aria-hidden="true" className="mr-1 shrink-0 text-pos-warning" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-pos-text" title={cliente?.nombre}>
          {cliente ? cliente.nombre : "Venta fiada"}
        </p>
        <p className="text-xs tabular-nums text-pos-text/80">
          {!cliente ? "Falta el cliente" : deuda > 0 ? `Ya debe ${money.format(deuda)}` : "Sin deuda"}
        </p>
      </div>
      <button type="button" className="btn min-h-11 shrink-0 px-3 text-sm text-pos-forest underline underline-offset-4" onClick={onElegir}>
        {cliente ? "Cambiar" : "Elegir cliente"}
      </button>
      <button type="button" className="btn h-11 w-11 shrink-0 p-0" onClick={onSalir} aria-label="Salir del modo fiado" title="Salir del modo fiado">
        <X size={18} />
      </button>
    </div>
  );
}
