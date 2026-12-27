import { CheckCircle2 } from "lucide-react";

/** Aviso de éxito. Se queda fijo arriba al bajar; `className` cambia la distancia (p. ej. "top-0" dentro de un modal). */
export function Aviso({ mensaje, className = "top-[calc(var(--header-h,4rem)+0.5rem)]" }: { mensaje: string; className?: string }) {
  return (
    <p
      role="status"
      className={`sticky z-10 flex animate-entrar items-center gap-3 rounded-xl border border-pos-accent/50 bg-pos-accentSoft px-4 py-3 text-sm font-semibold text-pos-forest ${className}`}
    >
      <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
      {mensaje}
    </p>
  );
}
