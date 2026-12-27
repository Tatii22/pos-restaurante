import { X } from "lucide-react";
import { Buscador } from "../../shared/Buscador";
import { FiltroChips } from "../../shared/FiltroChips";
import type { FiltroEstado, FiltroPago, Filtros, FiltroTipo } from "./ventaHistorial";

const ESTADOS: { id: FiltroEstado; etiqueta: string }[] = [
  { id: "ALL", etiqueta: "Todas" },
  { id: "DESPACHADA", etiqueta: "Despachadas" },
  { id: "ANULADA", etiqueta: "Anuladas" },
  { id: "CANCELADA", etiqueta: "Canceladas" }
];

type Props = {
  filtros: Filtros;
  conteo: Record<FiltroEstado, number>;
  hayFiltros: boolean;
  onCambiar: (cambios: Partial<Filtros>) => void;
  onLimpiar: () => void;
};

export function FiltrosHistorial({ filtros, conteo, hayFiltros, onCambiar, onLimpiar }: Props) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-[1fr_11rem_11rem] md:gap-3">
        <Buscador
          etiqueta="Buscar venta"
          placeholder="N.º, cliente, teléfono o mesero…"
          valor={filtros.busqueda}
          onCambiar={(busqueda) => onCambiar({ busqueda })}
          className="col-span-2 md:col-span-1"
        />
        <select
          className="input min-h-11"
          aria-label="Tipo de venta"
          value={filtros.tipo}
          onChange={(e) => onCambiar({ tipo: e.target.value as FiltroTipo })}
        >
          <option value="ALL">Todos los tipos</option>
          <option value="LOCAL">Local</option>
          <option value="PARA_LLEVAR">Para llevar</option>
          <option value="DOMICILIO">Domicilio</option>
        </select>
        <select
          className="input min-h-11"
          aria-label="Forma de pago"
          value={filtros.pago}
          onChange={(e) => onCambiar({ pago: e.target.value as FiltroPago })}
        >
          <option value="ALL">Todos los pagos</option>
          <option value="EFECTIVO">Efectivo</option>
          <option value="TRANSFERENCIA">Transferencia</option>
          <option value="MIXTO">Mixto</option>
          <option value="FIADO">Fiado</option>
        </select>
      </div>

      <FiltroChips
        etiqueta="Filtrar por estado"
        opciones={ESTADOS.map((e) => ({ ...e, cantidad: conteo[e.id] }))}
        valor={filtros.estado}
        onCambiar={(estado) => onCambiar({ estado })}
      >
        {hayFiltros && (
          <button type="button" className="btn min-h-11 animate-aparecer px-3 text-pos-text/80 hover:bg-pos-bg" onClick={onLimpiar}>
            <X size={18} aria-hidden="true" />
            Limpiar filtros
          </button>
        )}
      </FiltroChips>
    </div>
  );
}
