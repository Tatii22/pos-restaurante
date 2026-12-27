import type { ReporteCierreTurno, Turno } from "../../shared/types";
import { dineroConSigno } from "../../shared/utils";

/**
 * De dónde sale lo que debe haber en caja. `totalEfectivo` y `totalTransferencia`
 * del reporte ya incluyen los abonos de fiado: se restan para mostrarlos aparte.
 */
export function DesgloseTurno({ turno, reporte }: { turno: Turno; reporte: ReporteCierreTurno }) {
  const abonosE = Number(reporte.totalAbonosEfectivo ?? 0);
  const abonosT = Number(reporte.totalAbonosTransferencia ?? 0);
  const filas = [
    { titulo: "Base de caja", efectivo: Number(turno.montoInicial), transferencia: 0 },
    { titulo: "Ventas", efectivo: Number(reporte.totalEfectivo) - abonosE, transferencia: Number(reporte.totalTransferencia) - abonosT },
    { titulo: "Abonos de fiado", efectivo: abonosE, transferencia: abonosT },
    { titulo: "Gastos de caja", efectivo: -Number(reporte.totalGastosEfectivo), transferencia: -Number(reporte.totalGastosTransferencia) }
  ];
  const total = filas.reduce((t, f) => ({ e: t.e + f.efectivo, t: t.t + f.transferencia }), { e: 0, t: 0 });

  return (
    <>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-pos-border text-xs text-pos-text/80">
            <th scope="col" className="py-2 text-left font-medium">
              <span className="sr-only">Concepto</span>
            </th>
            <th scope="col" className="py-2 pl-2 text-right font-medium">Efectivo</th>
            <th scope="col" className="py-2 pl-2 text-right font-medium">Transferencia</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.titulo} className="border-b border-pos-border/60">
              <th scope="row" className="py-3 text-left font-medium">{f.titulo}</th>
              <Monto valor={f.efectivo} />
              <Monto valor={f.transferencia} />
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-bold text-pos-forest">
            <th scope="row" className="pt-3 text-left">Debe haber</th>
            <td className="whitespace-nowrap pl-2 pt-3 text-right tabular-nums">{dineroConSigno(total.e)}</td>
            <td className="whitespace-nowrap pl-2 pt-3 text-right tabular-nums">{dineroConSigno(total.t)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="mt-4 flex items-baseline justify-between gap-3 rounded-xl bg-pos-accentSoft px-3 py-3 text-pos-forest md:px-4">
        <span className="text-sm font-semibold">Total del turno</span>
        <span className="text-xl font-bold tabular-nums">{dineroConSigno(total.e + total.t)}</span>
      </p>
    </>
  );
}

function Monto({ valor }: { valor: number }) {
  return (
    <td className={`whitespace-nowrap py-3 pl-2 text-right tabular-nums ${valor < 0 ? "text-pos-danger" : valor === 0 ? "text-pos-text/70" : ""}`}>
      {dineroConSigno(valor)}
    </td>
  );
}
