import { useEffect, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { ErrorState } from "../../shared/EstadosVista";
import type { Turno } from "../../shared/types";
import { numeroTurno } from "../../shared/utils";
import { describirDiferencia } from "./cierre";

/** Tiempo para leer la despedida y alcanzar a imprimir antes de salir solo. */
const ESPERA_MS = 8000;
const ESPERA_IMPRESO_MS = 1500;
/** Lo que dura `animate-desvanecer`. */
const FUNDIDO_MS = 250;

/**
 * Fin del cierre: se despide y saca a la caja de la sesión. Imprimir detiene la
 * cuenta. Lo pinta el layout, no TurnosPage: al quedar sin turno el layout
 * desmonta la página y la despedida se perdería.
 */
export function DespedidaTurno({ turno, onSalir }: { turno: Turno; onSalir: () => void }) {
  const [saliendo, setSaliendo] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const salirRef = useRef(onSalir);
  salirRef.current = onSalir;
  const imprimirM = useMutation({ mutationFn: () => posApi.imprimirCierreTurno(turno.id) });
  const diferencia = Number(turno.diferenciaTotal ?? 0);
  const contando = imprimirM.isIdle && !saliendo;

  useEffect(() => panelRef.current?.focus(), []);

  useEffect(() => {
    if (saliendo) {
      const t = setTimeout(() => salirRef.current(), FUNDIDO_MS);
      return () => clearTimeout(t);
    }
    if (!imprimirM.isIdle && !imprimirM.isSuccess) return;
    const t = setTimeout(() => setSaliendo(true), imprimirM.isSuccess ? ESPERA_IMPRESO_MS : ESPERA_MS);
    return () => clearTimeout(t);
  }, [saliendo, imprimirM.isIdle, imprimirM.isSuccess]);

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-despedida"
      aria-describedby="texto-despedida"
      className={`fixed inset-0 z-50 !mt-0 grid place-items-center overflow-y-auto bg-pos-accentSoft p-4 outline-none ${saliendo ? "animate-desvanecer" : "animate-aparecer"}`}
    >
      <div className="w-full max-w-sm text-center">
        <div aria-hidden="true" className="relative mx-auto h-24 w-24">
          <span className="absolute inset-0 animate-onda rounded-full bg-pos-mint/40" />
          <span className="absolute inset-0 animate-onda rounded-full bg-pos-mint/40 [animation-delay:350ms]" />
          <span className="relative grid h-24 w-24 animate-brotar place-items-center rounded-full bg-pos-forest text-white">
            <svg viewBox="0 0 24 24" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} strokeDasharray={1} className="animate-trazar" />
            </svg>
          </span>
        </div>

        <h2 id="titulo-despedida" className="mt-6 animate-entrar text-3xl font-bold text-pos-forest [animation-delay:450ms]">
          ¡Hasta pronto!
        </h2>
        <p id="texto-despedida" className="mt-2 animate-entrar text-pos-text [animation-delay:550ms]">
          Cerraste el turno #{numeroTurno(turno)}. Gracias por tu trabajo de hoy.
        </p>
        <p className={`mx-auto mt-4 w-fit animate-entrar rounded-full bg-pos-card px-4 py-2 text-sm font-semibold tabular-nums [animation-delay:650ms] ${describirDiferencia(diferencia).clase}`}>
          {diferencia === 0 ? "La caja cuadró" : describirDiferencia(diferencia).texto}
        </p>

        <div className="mt-8 animate-entrar [animation-delay:750ms]">
          {imprimirM.isError && (
            <div className="mb-3 space-y-1">
              <ErrorState error={imprimirM.error} />
              <p className="text-xs text-pos-text">El turno ya está cerrado: puedes reintentar o salir sin imprimir.</p>
            </div>
          )}
          <div className="grid gap-2">
            {!imprimirM.isSuccess && (
              <button type="button" className="btn-primary min-h-12 gap-2" aria-busy={imprimirM.isPending} disabled={imprimirM.isPending || saliendo} onClick={() => imprimirM.mutate()}>
                <Printer size={18} aria-hidden="true" />
                {imprimirM.isPending ? "Imprimiendo…" : imprimirM.isError ? "Reintentar impresión" : "Imprimir cierre"}
              </button>
            )}
            <button type="button" className="btn-ghost min-h-12" disabled={imprimirM.isPending || saliendo} onClick={() => setSaliendo(true)}>
              Salir ahora
            </button>
          </div>
          <div className="mt-5 h-10">
            {imprimirM.isSuccess ? (
              <p role="status" className="text-sm text-pos-text">Cierre impreso. Saliendo…</p>
            ) : (
              contando && (
                <>
                  <p className="text-sm text-pos-text">La sesión se cierra sola en unos segundos</p>
                  <span aria-hidden="true" className="mt-2 block h-1 overflow-hidden rounded-full bg-pos-forest/15">
                    <span className="block h-full origin-left animate-agotar rounded-full bg-pos-forest" style={{ animationDuration: `${ESPERA_MS}ms` }} />
                  </span>
                </>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
