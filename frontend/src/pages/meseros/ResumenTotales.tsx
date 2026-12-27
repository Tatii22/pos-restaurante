import { Banknote, ReceiptText, Smartphone, type LucideIcon } from "lucide-react";
import { money } from "../../shared/utils";
import type { MeseroPendientes } from "../../shared/types";

function Dato({ titulo, valor, nota, icono: Icono, claseIcono, className = "" }: {
  titulo: string;
  valor: string;
  nota: string;
  icono: LucideIcon;
  claseIcono: string;
  className?: string;
}) {
  return (
    <div className={`card flex min-w-0 items-start gap-3 p-3 md:p-4 ${className}`}>
      <span aria-hidden="true" className={`hidden h-10 w-10 shrink-0 place-items-center rounded-lg sm:grid ${claseIcono}`}>
        <Icono size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-pos-text/80">{titulo}</p>
        <p className="text-xl font-bold tabular-nums text-pos-text md:text-2xl">{valor}</p>
        <p className="text-xs text-pos-text/80">{nota}</p>
      </div>
    </div>
  );
}

/** Totales del turno por confirmar. Solo se muestra si hay algo pendiente. */
export function ResumenTotales({ meseros }: { meseros: MeseroPendientes[] }) {
  const efectivo = meseros.reduce((s, m) => s + Number(m.totalEfectivo), 0);
  const transferencia = meseros.reduce((s, m) => s + Number(m.totalTransferencia), 0);
  const ventas = meseros.reduce((n, m) => n + m.cantidadVentas, 0);
  const conPendientes = meseros.filter((m) => m.cantidadVentas > 0).length;

  return (
    <section aria-label="Totales del turno por confirmar" className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-4">
      <Dato
        titulo="Efectivo"
        valor={money.format(efectivo)}
        nota="Te lo deben entregar"
        icono={Banknote}
        claseIcono="bg-pos-accentSoft text-pos-forest"
      />
      <Dato
        titulo="Transferencias"
        valor={money.format(transferencia)}
        nota="Revisa que llegaron"
        icono={Smartphone}
        claseIcono="bg-pos-infoSoft text-pos-info"
      />
      <Dato
        titulo="Ventas por confirmar"
        valor={String(ventas)}
        nota={conPendientes === 1 ? "De 1 mesero" : `De ${conPendientes} meseros`}
        icono={ReceiptText}
        claseIcono="bg-pos-warningSoft text-pos-warning"
        className="col-span-2 md:col-span-1"
      />
    </section>
  );
}
