import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import { getErrorMessageExcept, getFieldError } from "../../shared/utils";
import type { Usuario } from "../../types";
import { ROLES } from "./roles";

const CAMPOS = ["username", "password", "rol"];
export type DatosUsuario = { username: string; password: string; rol: string };

type Props = {
  /** Sin usuario se crea uno nuevo. */
  usuario?: Usuario;
  guardando: boolean;
  error: unknown;
  onCancelar: () => void;
  onGuardar: (datos: DatosUsuario) => void;
};

export function ModalUsuario({ usuario, guardando, error, onCancelar, onGuardar }: Props) {
  const [username, setUsername] = useState(usuario?.username ?? "");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [rol, setRol] = useState(usuario?.rol ?? "CAJA");
  const claveCorta = password.length > 0 && password.length < 6;
  const completo = username.trim().length >= 3 && !claveCorta && (!!usuario || password.length >= 6);

  return (
    <ModalBase titulo={usuario ? "Editar usuario" : "Nuevo usuario"} idTitulo="titulo-usuario" onClose={guardando ? undefined : onCancelar}>
      <form
        className="mt-4 space-y-4"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          if (completo && !guardando) onGuardar({ username: username.trim(), password, rol });
        }}
      >
        <div>
          <label className="label" htmlFor="usuario-nombre">Usuario</label>
          <input
            id="usuario-nombre"
            className="input min-h-11"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={100}
            autoCapitalize="none"
            autoComplete="off"
            autoFocus
            aria-describedby="usuario-nombre-ayuda usuario-nombre-error"
          />
          <p id="usuario-nombre-ayuda" className="mt-1 text-xs text-pos-text/80">Con este nombre inicia sesión. Mínimo 3 letras.</p>
          <FieldError id="usuario-nombre-error" message={getFieldError(error, "username")} />
        </div>
        <div>
          <label className="label" htmlFor="usuario-rol">Rol</label>
          <select id="usuario-rol" className="input min-h-11" value={rol} onChange={(e) => setRol(e.target.value)} aria-describedby="usuario-rol-ayuda usuario-rol-error">
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>{r.nombre}</option>
            ))}
          </select>
          <p id="usuario-rol-ayuda" className="mt-1 text-xs text-pos-text/80">{ROLES.find((r) => r.id === rol)?.detalle}</p>
          <FieldError id="usuario-rol-error" message={getFieldError(error, "rol")} />
        </div>
        <div>
          <label className="label" htmlFor="usuario-clave">{usuario ? "Contraseña nueva (opcional)" : "Contraseña"}</label>
          <div className="relative">
            <input
              id="usuario-clave"
              className="input min-h-11 pr-12"
              type={visible ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              maxLength={60}
              autoComplete="new-password"
              aria-describedby="usuario-clave-ayuda usuario-clave-error"
            />
            <button
              type="button"
              className="btn absolute right-0 top-0 h-11 w-11 p-0"
              aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
              onClick={() => setVisible((v) => !v)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          <p id="usuario-clave-ayuda" className={`mt-1 text-xs ${claveCorta ? "font-medium text-pos-danger" : "text-pos-text/80"}`}>
            {usuario && !password ? "Déjala vacía para no cambiarla." : "Mínimo 6 caracteres."}
          </p>
          <FieldError id="usuario-clave-error" message={getFieldError(error, "password")} />
        </div>
        {!!error && <ErrorState message={getErrorMessageExcept(error, CAMPOS)} />}
        <div className="acciones-modal">
          <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary min-h-11" aria-busy={guardando} disabled={!completo || guardando}>
            {guardando ? "Guardando…" : usuario ? "Guardar cambios" : "Crear usuario"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}
