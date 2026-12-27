import { useQuery } from "@tanstack/react-query";
import { PackageOpen } from "lucide-react";
import { posApi } from "../shared/api/posApi";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import type { InventarioDiario } from "../types";

function estado(i: InventarioDiario) {
  if (i.agotado || i.stockActual <= 0) return <span className="badge-danger">Agotado</span>;
  if (i.stockActual <= i.stockMinimo) return <span className="badge-warning">Se está acabando</span>;
  return <span className="badge-success">Disponible</span>;
}

/** Inventario del menú del día, solo lectura para el admin (la caja lo crea y reabastece). */
export function InventarioPage() {
  const inventarioQ = useQuery({ queryKey: ["inventario-admin"], queryFn: () => posApi.getInventarioDiario() });
  const items = [...(inventarioQ.data ?? [])].sort((a, b) => a.stockActual - b.stockActual);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-pos-forest">Inventario del día</h1>
        <p className="text-sm text-pos-muted">Stock del menú de hoy. La caja lo crea al abrir turno y lo reabastece desde las alertas.</p>
      </header>

      <section className="card overflow-hidden p-0">
        {inventarioQ.isLoading && <LoadingState label="Cargando inventario…" rows={4} className="p-4" />}
        {inventarioQ.isError && <ErrorState error={inventarioQ.error} className="m-4" />}
        {inventarioQ.isSuccess && items.length === 0 && (
          <EmptyState icon={PackageOpen} message="Hoy todavía no hay menú del día. Se crea cuando la caja abre turno." />
        )}
        {items.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className="th">Producto</th>
                  <th className="th-num">Inicial</th>
                  <th className="th-num">Actual</th>
                  <th className="th-num">Mínimo</th>
                  <th className="th">Estado</th>
                </tr>
              </thead>
              <tbody>
                {items.map((i) => (
                  <tr key={i.id} className="border-t border-pos-border">
                    <td className="td font-medium">{i.producto}</td>
                    <td className="td-monto">{i.stockInicial}</td>
                    <td className="td-monto font-semibold">{i.stockActual}</td>
                    <td className="td-monto text-pos-muted">{i.stockMinimo}</td>
                    <td className="td">{estado(i)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
