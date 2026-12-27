import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useSalida } from "../../shared/hooks";

type Props = {
  showSuccessToast: boolean;
  /** Número del pedido recién registrado (el mismo del historial). */
  numeroPedido: string | null;
  setShowSuccessToast: (value: boolean) => void;
  /** La comanda no salió por la impresora. */
  impresionWarn: string | null;
  setImpresionWarn: (value: string | null) => void;
  stockWarn: string | null;
  setStockWarn: (value: string | null) => void;
  validationWarns: string[];
  setValidationWarns: (value: string[]) => void;
};

/** Avisos flotantes de la pantalla de ventas: venta exitosa, sin stock y validaciones. */
export function AvisosVenta({
  showSuccessToast,
  numeroPedido,
  setShowSuccessToast,
  impresionWarn,
  setImpresionWarn,
  stockWarn,
  setStockWarn,
  validationWarns,
  setValidationWarns,
}: Props) {
  return (
    // Siempre montado: el lector de pantalla anuncia lo que se agrega dentro
    <div
      aria-live="polite"
      className="pointer-events-none fixed left-4 right-4 top-20 z-50 flex flex-col items-end gap-2 sm:left-auto sm:max-w-md"
    >
      <Aviso visible={showSuccessToast} tono="exito" onCerrar={() => setShowSuccessToast(false)}>
        <p className="font-semibold">{numeroPedido ? `Pedido #${numeroPedido} registrado` : "Venta exitosa"}</p>
      </Aviso>

      <Aviso visible={!!impresionWarn} tono="alerta" onCerrar={() => setImpresionWarn(null)}>
        <p className="font-semibold">{impresionWarn}</p>
      </Aviso>

      <Aviso visible={!!stockWarn} tono="alerta" onCerrar={() => setStockWarn(null)}>
        <p className="font-semibold">{stockWarn}</p>
      </Aviso>

      <Aviso visible={validationWarns.length > 0} tono="alerta" onCerrar={() => setValidationWarns([])}>
        <p className="font-semibold">No se puede continuar por estas validaciones:</p>
        <ul className="mt-1 list-disc pl-5">
          {validationWarns.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      </Aviso>
    </div>
  );
}

const TONOS = {
  exito: "border-pos-accent/50 bg-pos-accentSoft text-pos-forest",
  alerta: "border-pos-warning/30 bg-pos-warningSoft text-pos-text",
};

function Aviso({
  visible,
  tono,
  onCerrar,
  children,
}: {
  visible: boolean;
  tono: keyof typeof TONOS;
  onCerrar: () => void;
  children: ReactNode;
}) {
  const { montado, saliendo } = useSalida(visible);
  // Durante la salida el valor ya está vacío: se sigue mostrando el último contenido
  const ultimo = useRef(children);
  useEffect(() => {
    if (visible) ultimo.current = children;
  }, [visible, children]);

  if (!montado) return null;
  return (
    <div
      className={`flex w-full items-center gap-3 rounded-xl border py-1 pl-4 pr-1 text-sm shadow-pos sm:w-auto ${TONOS[tono]} ${
        saliendo ? "animate-salir" : "pointer-events-auto animate-entrar"
      }`}
    >
      <div className="min-w-0 flex-1 py-2">{visible ? children : ultimo.current}</div>
      <button
        type="button"
        aria-label="Cerrar aviso"
        className="btn h-11 w-11 shrink-0 self-start p-0 hover:bg-pos-card/60"
        onClick={onCerrar}
      >
        <X size={18} />
      </button>
    </div>
  );
}
