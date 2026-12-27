import { UserRound } from "lucide-react";
import { EmptyState } from "../../shared/EstadosVista";
import type { Usuario } from "../../shared/types";

function fechaTurno(fecha?: string | null) {
  if (!fecha) return "-";
  return new Date(fecha).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Meseros temporales para el ADMIN: solo lectura. Los crea, les cambia el PIN
 * y los desactiva la caja desde la página Meseros.
 */
export function MeserosTemporalesLista({ usuarios, buscando }: { usuarios: Usuario[]; buscando: boolean }) {
  if (usuarios.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={UserRound}
          message={buscando ? "No hay meseros temporales que coincidan." : "Aún no hay meseros temporales."}
        />
      </div>
    );
  }
  return (
    <div className="card overflow-x-auto p-0">
      <p className="px-4 pt-4 text-sm text-pos-muted">
        Los crea la caja en cada turno y se desactivan al cerrarlo. Aquí solo se consultan.
      </p>
      <table className="mt-2 w-full text-sm">
        <thead className="bg-pos-bg">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-pos-muted">Nombre</th>
            <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-pos-muted">Turno</th>
            <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-pos-muted">Estado</th>
          </tr>
        </thead>
        <tbody>
          {usuarios.map((u) => (
            <tr key={u.id} className="border-t border-pos-border">
              <td className="px-4 py-3">
                <span className="font-semibold">{u.nombreVisible ?? u.username}</span>{" "}
                <span className="badge-neutral">temporal</span>
              </td>
              <td className="px-4 py-3 text-pos-muted">
                Turno #{u.turnoNumero ?? u.turnoId ?? "-"} · {fechaTurno(u.turnoFechaApertura)}
              </td>
              <td className="px-4 py-3 text-center">
                {u.activo ? <span className="badge-success">Activo</span> : <span className="badge-neutral">Inactivo</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
