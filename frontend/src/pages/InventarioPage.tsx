import { useQuery } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { PackageOpen } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";

export function InventarioPage() {
  const menuQ = useQuery({ queryKey: ["inventario-menu"], queryFn: () => posApi.catalogoHoy() });

  return (
    <div className="grid gap-4">
      <h2 className="text-2xl font-semibold">Inventario</h2>
      <div className="card p-4">
        <p className="mb-3 text-sm text-pos-muted">Vista rápida de disponibilidad (menu del día)</p>
        {menuQ.isLoading && <LoadingState label="Cargando inventario…" />}
        {menuQ.isError && <ErrorState error={menuQ.error} />}
        {menuQ.isSuccess && (menuQ.data?.menuDiario || []).length === 0 && (
          <EmptyState icon={PackageOpen} message="Aún no hay productos en el menú del día." />
        )}
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {(menuQ.data?.menuDiario || []).map((p) => (
            <div key={p.id} className="rounded-xl border border-pos-border p-3">
              <p className="font-medium">{p.nombre}</p>
              <p className={p.agotado ? "text-xs text-pos-danger" : "text-xs text-pos-forest"}>
                {p.agotado ? "Agotado" : "Disponible"}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
