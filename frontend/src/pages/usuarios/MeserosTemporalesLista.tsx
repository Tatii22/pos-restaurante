import type { Usuario } from "../../shared/types";
import { fechaHoraCorta } from "../../shared/utils";

/**
 * Meseros temporales para el ADMIN: solo lectura. Los crea, les cambia el PIN
 * y los desactiva la caja desde la página Meseros.
 */
export function MeserosTemporalesLista({ usuarios }: { usuarios: Usuario[] }) {
  return (
    <ul className="card divide-y divide-pos-border overflow-hidden">
      {usuarios.map((u) => (
        <li key={u.id} className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="break-words font-semibold">{u.nombreVisible ?? u.username}</p>
            <p className="text-sm tabular-nums text-pos-text/80">
              Turno #{u.turnoNumero ?? "—"}
              {u.turnoFechaApertura && ` · ${fechaHoraCorta(u.turnoFechaApertura)}`}
            </p>
          </div>
          <span className={`shrink-0 ${u.activo ? "badge-success" : "badge-neutral"}`}>{u.activo ? "Activo" : "Inactivo"}</span>
        </li>
      ))}
    </ul>
  );
}
