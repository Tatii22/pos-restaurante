type Props = {
  esDomi: boolean;
  esMesero: boolean;
  modoFiado: boolean;
  hayCliente: boolean;
  guardando: boolean;
  enviandoCocina: boolean;
  checkoutMode: "SALON" | "LLEVAR";
  onEnviarDomicilio: () => void;
  onRegistrarFiado: () => void;
  onCobrar: (mode: "SALON" | "LLEVAR") => void;
};

/** Botones de cobro según el rol y el modo (domicilio, fiado o caja/mesero). */
export function AccionesCobro({
  esDomi,
  esMesero,
  modoFiado,
  hayCliente,
  guardando,
  enviandoCocina,
  checkoutMode,
  onEnviarDomicilio,
  onRegistrarFiado,
  onCobrar,
}: Props) {
  if (esDomi) {
    return (
      <>
        <button className="btn-primary min-h-11" disabled={guardando || enviandoCocina} onClick={onEnviarDomicilio}>
          {guardando ? "Guardando…" : "Enviar pedido"}
        </button>
        <p className="text-xs text-pos-muted">Para domicilio debes completar teléfono, dirección y valor del domicilio.</p>
      </>
    );
  }

  if (modoFiado) {
    return (
      <button
        className="btn-primary min-h-11"
        disabled={guardando || !hayCliente}
        onClick={onRegistrarFiado}
        title={!hayCliente ? "Selecciona un cliente para continuar" : ""}
      >
        Registrar fiado
      </button>
    );
  }

  const ocupado = guardando || enviandoCocina;
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-soft min-h-11" disabled={ocupado} onClick={() => onCobrar("LLEVAR")}>
          {enviandoCocina && checkoutMode === "LLEVAR" ? "Enviando…" : "Para llevar"}
        </button>
        <button className="btn-primary min-h-11" disabled={ocupado} onClick={() => onCobrar("SALON")}>
          {enviandoCocina && checkoutMode === "SALON" ? "Enviando a cocina…" : "Cobrar"}
        </button>
      </div>
      {esMesero && (
        <p className="text-xs text-pos-muted">La caja debe confirmar el efectivo que entregues y las transferencias recibidas.</p>
      )}
    </>
  );
}
