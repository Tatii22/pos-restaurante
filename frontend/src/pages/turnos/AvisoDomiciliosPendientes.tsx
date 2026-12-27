import { AlertTriangle, Truck } from "lucide-react";
import { Link } from "react-router-dom";

/** Aviso en el cierre de turno: con domicilios sin despachar el turno no se puede cerrar. */
export function AvisoDomiciliosPendientes({ cantidad }: { cantidad: number }) {
  if (cantidad <= 0) return null;
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-4 text-sm text-pos-warning sm:flex-row sm:items-center"
    >
      <AlertTriangle size={18} aria-hidden="true" className="shrink-0" />
      <p className="flex-1 font-semibold">
        {cantidad === 1 ? "Hay 1 domicilio" : `Hay ${cantidad} domicilios`} sin despachar. Despáchalos o cancélalos antes de
        cerrar el turno.
      </p>
      <Link to="/domicilios" className="btn-soft inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap">
        <Truck size={18} />
        Ir a Domicilios
      </Link>
    </div>
  );
}
