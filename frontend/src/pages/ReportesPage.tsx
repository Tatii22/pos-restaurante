import { useState } from "react";
import { CierreMesTab } from "./reportes/CierreMesTab";
import { ReporteVentasTab } from "./reportes/ReporteVentasTab";
import { TurnosHistoricoTab } from "./reportes/TurnosHistoricoTab";

/**
 * Qué muestra cada pestaña (sin repetir el Dashboard):
 * - Ventas: detalle filtrable del rango, por método de pago y por canal.
 * - Turnos: solo el histórico de turnos.
 * - Cierre de mes: informe consolidado exportable (PDF/Excel).
 */
const PESTANAS = [
  { id: "ventas", label: "Ventas" },
  { id: "turnos", label: "Turnos" },
  { id: "cierre", label: "Cierre de mes" }
] as const;

type Pestana = (typeof PESTANAS)[number]["id"];

export function ReportesPage() {
  const [tab, setTab] = useState<Pestana>("ventas");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-pos-forest">Reportes</h1>
        <p className="text-sm text-pos-muted">Detalle de ventas, histórico de turnos e informe de cierre de mes.</p>
      </header>
      <div role="tablist" aria-label="Reportes" className="flex gap-2 overflow-x-auto">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            role="tab"
            aria-selected={tab === p.id}
            className={`${tab === p.id ? "btn-soft" : "btn-ghost"} whitespace-nowrap`}
            onClick={() => setTab(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {tab === "ventas" && <ReporteVentasTab />}
      {tab === "turnos" && <TurnosHistoricoTab />}
      {tab === "cierre" && <CierreMesTab />}
    </div>
  );
}
