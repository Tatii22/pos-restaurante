import { useState } from "react";
import { Pestanas } from "../shared/Pestanas";
import { CierreMesTab } from "./reportes/CierreMesTab";
import { ResumenTab } from "./reportes/ResumenTab";
import { ReporteVentasTab } from "./reportes/ReporteVentasTab";
import { TurnosHistoricoTab } from "./reportes/TurnosHistoricoTab";

/**
 * Qué muestra cada pestaña:
 * - Resumen: cuánto se ganó y cuánto se gastó en el rango, con las gráficas.
 * - Ventas: detalle filtrable del rango, por método de pago y por canal.
 * - Turnos: histórico de turnos y el detalle de cada uno.
 * - Cierre de mes: informe consolidado exportable (PDF/Excel).
 */
const PESTANAS = [
  { id: "resumen", etiqueta: "Resumen" },
  { id: "ventas", etiqueta: "Ventas" },
  { id: "turnos", etiqueta: "Turnos" },
  { id: "cierre", etiqueta: "Cierre de mes" }
] as const;

const DETALLE: Record<Pestana, string> = {
  resumen: "Cuánto se ganó y cuánto se gastó en las fechas que elijas.",
  ventas: "Ventas despachadas en las fechas que elijas. Las anuladas no cuentan.",
  turnos: "Cuánto se ganó y se gastó en cada turno, y si la caja cuadró.",
  cierre: "El informe completo del mes, para descargar en PDF o Excel."
};

type Pestana = (typeof PESTANAS)[number]["id"];

export function ReportesPage() {
  const [tab, setTab] = useState<Pestana>("resumen");

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-pos-forest">Reportes</h1>
        <p className="text-sm text-pos-text/80">{DETALLE[tab]}</p>
      </header>
      <Pestanas etiqueta="Reportes" opciones={PESTANAS} valor={tab} onCambiar={setTab} />

      {tab === "resumen" && <ResumenTab />}
      {tab === "ventas" && <ReporteVentasTab />}
      {tab === "turnos" && <TurnosHistoricoTab />}
      {tab === "cierre" && <CierreMesTab />}
    </div>
  );
}
