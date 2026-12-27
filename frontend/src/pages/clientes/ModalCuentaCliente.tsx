import { ModalBase } from "../../shared/ModalBase";
import { CuentaCliente, type PropsCuenta } from "./CuentaCliente";

/** La cuenta en un modal: celular y tablet, donde no cabe al lado de la lista. */
export function ModalCuentaCliente({ onClose, ...cuenta }: PropsCuenta & { onClose: () => void }) {
  return (
    <ModalBase titulo={cuenta.cliente.nombre} idTitulo="titulo-cuenta" onClose={onClose} ancho="max-w-xl" conBotonCerrar>
      <CuentaCliente {...cuenta} />
    </ModalBase>
  );
}
