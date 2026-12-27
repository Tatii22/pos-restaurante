import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { getErrorMessage } from "./utils";

/** Esqueleto de carga para listas, tablas y tarjetas. */
export function LoadingState({ label = "Cargando…", rows = 3, className = "" }: { label?: string; rows?: number; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`space-y-2 ${className}`}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-xl bg-pos-accentSoft" />
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

/** Estado vacío: icono + frase útil + acción opcional. */
export function EmptyState({
  message,
  icon: Icon = Inbox,
  action,
  className = ""
}: {
  message: string;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col items-center gap-2 px-3 py-8 text-center text-sm text-pos-text/80 ${className}`}>
      <Icon size={28} strokeWidth={1.5} aria-hidden="true" />
      <p>{message}</p>
      {action}
    </div>
  );
}

/** Caja de error con el mensaje del backend. Pasa `error` o un `message` ya resuelto. */
export function ErrorState({ error, message, className = "" }: { error?: unknown; message?: string; className?: string }) {
  const text = message ?? (error ? getErrorMessage(error) : "");
  if (!text) return null;
  return (
    <div role="alert" className={`rounded-xl bg-pos-dangerSoft p-3 text-sm text-pos-danger ${className}`}>
      {text}
    </div>
  );
}

/** Error al cargar datos, con "Reintentar". */
export function ErrorConReintento({
  error,
  onReintentar,
  cargando,
  className = ""
}: {
  error: unknown;
  onReintentar: () => void;
  cargando: boolean;
  className?: string;
}) {
  return (
    <div className={`space-y-2 ${className}`}>
      <ErrorState error={error} />
      <button type="button" className="btn-ghost min-h-11" onClick={onReintentar} aria-busy={cargando} disabled={cargando}>
        {cargando ? "Cargando…" : "Reintentar"}
      </button>
    </div>
  );
}

/** Mensaje de error bajo un campo. Usa el mismo `id` en el `aria-describedby` del input. */
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} className="field-error">
      {message}
    </p>
  );
}
