import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Ban, Eye, MoreVertical, Printer } from "lucide-react";

type Props = {
  etiqueta: string;
  puedeAnular: boolean;
  reimprimiendo: boolean;
  textoReimprimir: string;
  onDetalle: () => void;
  onReimprimir: () => void;
  /** Abre el modal de confirmación de anulación. */
  onAnular: () => void;
};

/** Acciones de una venta del historial en un menú de 3 puntos (Anular al final, en rojo). */
export function MenuAccionesVenta({ etiqueta, puedeAnular, reimprimiendo, textoReimprimir, onDetalle, onReimprimir, onAnular }: Props) {
  const [abierto, setAbierto] = useState(false);
  // fixed: la tabla tiene overflow-x-auto y recortaría un menú absoluto
  const [posicion, setPosicion] = useState<CSSProperties>({});
  const ref = useRef<HTMLDivElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false);
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        botonRef.current?.focus();
      }
    };
    const cerrar = () => setAbierto(false);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    window.addEventListener("scroll", cerrar, true);
    window.addEventListener("resize", cerrar);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
      window.removeEventListener("scroll", cerrar, true);
      window.removeEventListener("resize", cerrar);
    };
  }, [abierto]);

  function elegir(accion: () => void) {
    setAbierto(false);
    accion();
  }

  const item = "flex w-full items-center min-h-11 gap-2 px-3 text-left text-sm transition hover:bg-pos-bg active:bg-pos-accentSoft disabled:opacity-50";

  return (
    <div ref={ref} className="relative inline-block">
      <button
        ref={botonRef}
        type="button"
        className="btn-ghost inline-flex h-11 w-11 items-center justify-center p-0"
        aria-label={`Acciones de ${etiqueta}`}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => {
          const r = botonRef.current?.getBoundingClientRect();
          if (r) {
            const right = window.innerWidth - r.right;
            // Si no cabe debajo (~160 px), se abre hacia arriba
            setPosicion(window.innerHeight - r.bottom < 180 ? { right, bottom: window.innerHeight - r.top + 4 } : { right, top: r.bottom + 4 });
          }
          setAbierto((v) => !v);
        }}
      >
        <MoreVertical size={18} />
      </button>
      {abierto && (
        <div role="menu" style={posicion} className="fixed z-30 w-48 animate-entrar overflow-hidden rounded-xl border border-pos-border bg-pos-card py-1 shadow-pos">
          <button role="menuitem" type="button" className={item} onClick={() => elegir(onDetalle)}>
            <Eye size={18} /> Ver detalle
          </button>
          <button role="menuitem" type="button" className={item} disabled={reimprimiendo} onClick={() => elegir(onReimprimir)}>
            <Printer size={18} /> {textoReimprimir}
          </button>
          {puedeAnular && (
            <>
              <div className="my-1 border-t border-pos-border" />
              <button role="menuitem" type="button" className={`${item} text-pos-danger hover:bg-pos-dangerSoft`} onClick={() => elegir(onAnular)}>
                <Ban size={18} /> Anular venta
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
