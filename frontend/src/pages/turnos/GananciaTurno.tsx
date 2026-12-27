import { DetalleGanancia, type Renglon } from "../../shared/DetalleGanancia";
import { GraficasGanancia } from "../../shared/GraficasGanancia";
import type { ReporteCierreTurno } from "../../shared/types";
import { fechaHoraCorta } from "../../shared/utils";

type Props = {
  reporte: ReporteCierreTurno;
  /** Solo para el ADMIN: gastos administrativos hechos durante el turno. */
  gastosAdmin?: number;
};

/** Cuánto se ganó y cuánto se gastó en un turno (sin contar la base de caja). */
export function GananciaTurno({ reporte: r, gastosAdmin = 0 }: Props) {
  const abonosE = Number(r.totalAbonosEfectivo ?? 0);
  const abonosT = Number(r.totalAbonosTransferencia ?? 0);
  const efectivo = Number(r.totalEfectivo);
  const transferencia = Number(r.totalTransferencia);
  const gastosCaja = Number(r.totalGastosEfectivo) + Number(r.totalGastosTransferencia);

  // Los totales del reporte ya traen los abonos: se restan para mostrarlos aparte
  const entradas: Renglon[] = [
    { id: "ve", nombre: "Ventas en efectivo", monto: efectivo - abonosE },
    { id: "vt", nombre: "Ventas por transferencia", monto: transferencia - abonosT }
  ];
  if (abonosE) entradas.push({ id: "ae", nombre: "Abonos de fiado en efectivo", monto: abonosE });
  if (abonosT) entradas.push({ id: "at", nombre: "Abonos de fiado por transferencia", monto: abonosT });

  const gastos: Renglon[] = r.gastos.map((g) => ({
    id: g.id,
    nombre: g.descripcion,
    monto: Number(g.valor),
    nota: `${fechaHoraCorta(g.fecha)} · ${medio(Number(g.montoEfectivo ?? 0), Number(g.montoTransferencia ?? 0))}`
  }));
  if (gastosAdmin) gastos.push({ id: "admin", nombre: "Gastos administrativos", monto: gastosAdmin, nota: "Registrados durante el turno; no salen de la caja" });

  const entro = efectivo + transferencia;
  const gastado = gastosCaja + gastosAdmin;

  return (
    <div className="space-y-4">
      <GraficasGanancia entro={entro} gastado={gastado} efectivo={efectivo} transferencia={transferencia} />
      <DetalleGanancia
        entradas={entradas}
        gastos={gastos}
        entro={entro}
        gastado={gastado}
        sinGastos="No hubo gastos en este turno."
        nota={gastosAdmin ? "Lo que entró menos todos los gastos" : "Lo que entró menos los gastos de caja"}
      />
    </div>
  );
}

function medio(efectivo: number, transferencia: number): string {
  if (efectivo > 0 && transferencia > 0) return "Efectivo y transferencia";
  return transferencia > 0 ? "Transferencia" : "Efectivo";
}
