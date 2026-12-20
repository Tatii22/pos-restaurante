import { Link } from "react-router-dom";
import { AlertTriangle, UserCheck } from "lucide-react";

/** Aviso en el cierre de turno: hay ventas de mesero sin confirmar y el turno no se puede cerrar. */
export function AvisoMeserosPendientes({ cantidad }: { cantidad: number }) {
  if (cantidad <= 0) return null;
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-4 text-sm text-pos-warning sm:flex-row sm:items-center"
    >
      <AlertTriangle size={18} aria-hidden="true" className="shrink-0" />
      <p className="flex-1 font-semibold">
        {cantidad === 1 ? "Hay 1 venta de mesero" : `Hay ${cantidad} ventas de meseros`} sin confirmar. Confírmalas antes
        de cerrar el turno.
      </p>
      <Link to="/meseros" className="btn-soft inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap">
        <UserCheck size={18} />
        Ir a Meseros
      </Link>
    </div>
  );
}
