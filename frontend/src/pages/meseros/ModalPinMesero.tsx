import { TriangleAlert } from "lucide-react";
import { ModalBase } from "../../shared/ModalBase";

type Props = {
  nombre: string;
  pin: string;
  onListo: () => void;
};

/**
 * PIN recién creado o regenerado. Es la única vez que se ve: no se cierra al
 * tocar el fondo, solo con "Listo".
 */
export function ModalPinMesero({ nombre, pin, onListo }: Props) {
  return (
    <ModalBase titulo={`PIN de ${nombre}`} idTitulo="titulo-pin-mesero">
      <p
        className="mt-4 rounded-2xl bg-pos-accentSoft py-6 pl-[0.4em] text-center text-5xl font-bold tracking-[0.4em] tabular-nums text-pos-forest"
        aria-label={`PIN ${pin.split("").join(" ")}`}
      >
        {pin}
      </p>
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3 text-sm font-semibold text-pos-text">
        <TriangleAlert size={18} className="mt-0.5 shrink-0 text-pos-warning" aria-hidden="true" />
        Díselo al mesero ahora: no se volverá a mostrar.
      </p>
      <p className="mt-3 text-sm text-pos-text/80">
        En su celular: «Soy mesero», toca su nombre y escribe este PIN.
      </p>
      <div className="mt-6">
        <button className="btn-primary min-h-[44px] w-full" onClick={onListo} autoFocus>
          Listo
        </button>
      </div>
    </ModalBase>
  );
}
