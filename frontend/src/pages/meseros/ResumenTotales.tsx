import type { ReactNode } from "react";
import { ArrowLeftRight, Banknote, ReceiptText, Users } from "lucide-react";
import { money } from "../../shared/utils";
import type { MeseroPendientes } from "../../shared/types";

type Tono = "neutral" | "info" | "warning";

const TONOS: Record<Tono, { tarjeta: string; etiqueta: string; valor: string }> = {
  neutral: { tarjeta: "bg-pos-card", etiqueta: "text-pos-muted", valor: "text-pos-forest" },
  info: { tarjeta: "bg-pos-infoSoft border-pos-info/20", etiqueta: "text-pos-info", valor: "text-pos-info" },
  warning: { tarjeta: "bg-pos-warningSoft border-pos-warning/20", etiqueta: "text-pos-warning", valor: "text-pos-warning" }
};

function Tarjeta({ titulo, valor, icono, tono }: { titulo: string; valor: string; icono: ReactNode; tono: Tono }) {
  const t = TONOS[tono];
  return (
    <div className={`card p-4 ${t.tarjeta}`}>
      <p className={`flex items-center gap-2 text-sm font-semibold ${t.etiqueta}`}>
        <span aria-hidden="true">{icono}</span>
        {titulo}
      </p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${t.valor}`}>{valor}</p>
    </div>
  );
}

/** Totales del turno por confirmar: cuatro tarjetas (4 columnas; 2 en tablet; 1 en móvil). */
export function ResumenTotales({ meseros }: { meseros: MeseroPendientes[] }) {
  const efectivo = meseros.reduce((s, m) => s + Number(m.totalEfectivo), 0);
  const transferencia = meseros.reduce((s, m) => s + Number(m.totalTransferencia), 0);
  const ventas = meseros.reduce((n, m) => n + m.cantidadVentas, 0);
  const conPendientes = meseros.filter((m) => m.cantidadVentas > 0).length;
  // Activos del turno: los que pueden vender ahora, más los desactivados que aún deben algo.
  const delTurno = meseros.filter((m) => m.activo || m.cantidadVentas > 0).length;

  return (
    <section aria-label="Totales del turno por confirmar" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Tarjeta titulo="Efectivo por recibir" valor={money.format(efectivo)} icono={<Banknote size={18} />} tono="neutral" />
      <Tarjeta
        titulo="Transferencias por verificar"
        valor={money.format(transferencia)}
        icono={<ArrowLeftRight size={18} />}
        tono="info"
      />
      <Tarjeta titulo="Ventas por confirmar" valor={String(ventas)} icono={<ReceiptText size={18} />} tono="warning" />
      <Tarjeta
        titulo="Meseros con pendientes"
        valor={`${conPendientes} de ${delTurno}`}
        icono={<Users size={18} />}
        tono="neutral"
      />
    </section>
  );
}
