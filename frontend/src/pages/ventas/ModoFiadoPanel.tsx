import { HandCoins } from "lucide-react";
import { money } from "../../shared/utils";
import type { Cliente } from "../../types";
import { FiadoClienteSelector } from "./FiadoClienteSelector";

type Props = {
  selectedCliente: Cliente | null;
  setSelectedCliente: (cliente: Cliente | null) => void;
  salirModoFiado: () => void;
};

export function ModoFiadoPanel({ selectedCliente, setSelectedCliente, salirModoFiado }: Props) {
  return (
    <div className="rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold text-pos-warning">
          <HandCoins size={16} />
          Modo fiado activo
        </div>
        <button className="btn-ghost text-xs text-pos-warning" onClick={salirModoFiado}>
          Salir
        </button>
      </div>
      {selectedCliente ? (
        // ── Cliente ya seleccionado ───────────────────────────
        <div className="space-y-2">
          <div className="rounded-lg border border-pos-warning/30 bg-pos-card p-2">
            <p className="font-semibold">{selectedCliente.nombre}</p>
            <p className="text-xs text-pos-muted">{selectedCliente.telefono}</p>
            {selectedCliente.deudaTotal > 0 && (
              <p className="mt-1 text-xs font-semibold text-pos-danger">
                Deuda actual: {money.format(selectedCliente.deudaTotal)}
              </p>
            )}
          </div>
          <button
            className="btn-ghost text-xs text-pos-danger w-full"
            onClick={() => setSelectedCliente(null)}
          >
            Cambiar cliente
          </button>
        </div>
      ) : (
        // ── Selector de cliente: buscar existente O crear nuevo ─
        <FiadoClienteSelector
          onSelect={(c) => setSelectedCliente(c)}
        />
      )}
    </div>
  );
}
