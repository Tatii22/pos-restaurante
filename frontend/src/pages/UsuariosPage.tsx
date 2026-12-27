import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, Users } from "lucide-react";
import { AccionesFila } from "../shared/AccionesFila";
import { posApi } from "../shared/api/posApi";
import { Aviso } from "../shared/Aviso";
import { Buscador } from "../shared/Buscador";
import { EmptyState, ErrorConReintento, ErrorState, LoadingState } from "../shared/EstadosVista";
import { ModalEliminar } from "../shared/ModalEliminar";
import { Pestanas } from "../shared/Pestanas";
import { normalizarTexto } from "../shared/utils";
import type { Usuario } from "../types";
import { MeserosTemporalesLista } from "./usuarios/MeserosTemporalesLista";
import { ModalUsuario, type DatosUsuario } from "./usuarios/ModalUsuario";
import { nombreRol } from "./usuarios/roles";
import { useAvisoTemporal } from "./ventas/useAvisoTemporal";

const PESTANAS = [
  { id: "FIJOS", etiqueta: "Fijos" },
  { id: "TEMPORALES", etiqueta: "Meseros temporales" }
] as const;
type Abierto = { modal: "crear" } | { modal: "editar" | "eliminar"; usuario: Usuario } | null;

/** Quién puede entrar a la app y con qué rol. */
export function UsuariosPage() {
  const qc = useQueryClient();
  const usuariosQ = useQuery({ queryKey: ["usuarios-admin"], queryFn: () => posApi.getUsuarios() });
  const [pestana, setPestana] = useState<(typeof PESTANAS)[number]["id"]>("FIJOS");
  const [busqueda, setBusqueda] = useState("");
  const [abierto, setAbierto] = useState<Abierto>(null);
  const aviso = useAvisoTemporal<string | null>(null, 6000);
  const refrescar = () => qc.invalidateQueries({ queryKey: ["usuarios-admin"] });

  const guardarM = useMutation({
    mutationFn: async ({ usuario, datos }: { usuario?: Usuario; datos: DatosUsuario }) => {
      if (usuario) {
        await posApi.actualizarUsuario(usuario.id, {
          username: datos.username,
          rol: datos.rol,
          activo: usuario.activo,
          password: datos.password.trim() ? datos.password : undefined
        });
      } else await posApi.crearUsuario(datos);
    },
    onSuccess: async (_, { usuario, datos }) => {
      await refrescar();
      setAbierto(null);
      aviso.mostrar(usuario ? `Se guardaron los cambios de ${datos.username}.` : `${datos.username} ya puede iniciar sesión.`);
    }
  });
  const activarM = useMutation({
    mutationFn: ({ usuario: u, activo }: { usuario: Usuario; activo: boolean }) =>
      posApi.actualizarUsuario(u.id, { username: u.username, rol: u.rol, activo }),
    onSuccess: refrescar
  });
  const eliminarM = useMutation({
    mutationFn: (u: Usuario) => posApi.eliminarUsuario(u.id),
    onSuccess: async (_, u) => {
      await refrescar();
      setAbierto(null);
      aviso.mostrar(`${u.username} quedó eliminado.`);
    }
  });

  const temporales = pestana === "TEMPORALES";
  const deLaPestana = useMemo(
    () => (usuariosQ.data ?? []).filter((u) => u.rol !== "ADMIN" && !!u.temporal === temporales),
    [usuariosQ.data, temporales]
  );
  const q = normalizarTexto(busqueda.trim());
  const visibles = deLaPestana.filter((u) => !q || normalizarTexto(`${u.username} ${u.nombreVisible ?? ""} ${nombreRol(u.rol)}`).includes(q));

  function abrir(nuevo: Abierto) {
    guardarM.reset();
    eliminarM.reset();
    setAbierto(nuevo);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-pos-forest">Usuarios</h1>
          <p className="text-sm text-pos-text/80">
            {temporales ? "Los crea la caja en cada turno y se desactivan al cerrarlo. Aquí solo se consultan." : "Un usuario inactivo no puede entrar a la app."}
          </p>
        </div>
        {!temporales && (
          <button type="button" className="btn-primary min-h-11 w-full sm:w-auto" onClick={() => abrir({ modal: "crear" })}>
            <Plus size={18} aria-hidden="true" />
            Nuevo usuario
          </button>
        )}
      </header>

      {aviso.valor && <Aviso mensaje={aviso.valor} />}
      {activarM.isError && <ErrorState error={activarM.error} />}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Pestanas
          etiqueta="Tipo de usuarios"
          opciones={PESTANAS}
          valor={pestana}
          onCambiar={(p) => {
            setPestana(p);
            setBusqueda("");
          }}
        />
        <Buscador className="sm:flex-1" valor={busqueda} onCambiar={setBusqueda} etiqueta="Buscar usuario" placeholder={temporales ? "Nombre" : "Nombre o rol"} />
      </div>

      {usuariosQ.isLoading && <LoadingState label="Cargando usuarios…" rows={5} />}
      {usuariosQ.isError && <ErrorConReintento error={usuariosQ.error} onReintentar={() => usuariosQ.refetch()} cargando={usuariosQ.isFetching} />}
      {usuariosQ.isSuccess && visibles.length === 0 && (
        <div className="card">
          <EmptyState
            icon={q ? Search : Users}
            message={
              q ? `Nadie coincide con “${busqueda.trim()}”.` : temporales ? "Aún no hay meseros temporales." : "Aún no hay usuarios. Crea el de la caja para empezar."
            }
          />
        </div>
      )}

      {visibles.length > 0 && temporales && <MeserosTemporalesLista usuarios={visibles} />}
      {visibles.length > 0 && !temporales && (
        <ul className="card divide-y divide-pos-border overflow-hidden">
          {visibles.map((u) => {
            const cambiando = activarM.isPending && activarM.variables.usuario.id === u.id;
            return (
              <li key={u.id} className="flex flex-wrap items-center gap-x-3 px-4 py-3 sm:flex-nowrap sm:py-2">
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold">
                    {u.username} {!u.activo && <span className="badge-neutral align-middle">Inactivo</span>}
                  </p>
                  <p className="text-sm text-pos-text/80">{nombreRol(u.rol)}</p>
                </div>
                <AccionesFila
                  nombre={u.username}
                  activo={cambiando ? activarM.variables.activo : u.activo}
                  disabled={activarM.isPending}
                  onCambiarActivo={(activo) => activarM.mutate({ usuario: u, activo })}
                  onEditar={() => abrir({ modal: "editar", usuario: u })}
                  onEliminar={() => abrir({ modal: "eliminar", usuario: u })}
                />
              </li>
            );
          })}
        </ul>
      )}

      {(abierto?.modal === "crear" || abierto?.modal === "editar") && (
        <ModalUsuario
          usuario={abierto.modal === "editar" ? abierto.usuario : undefined}
          guardando={guardarM.isPending}
          error={guardarM.error}
          onCancelar={() => setAbierto(null)}
          onGuardar={(datos) => guardarM.mutate({ usuario: abierto.modal === "editar" ? abierto.usuario : undefined, datos })}
        />
      )}
      {abierto?.modal === "eliminar" && (
        <ModalEliminar
          que="usuario"
          nombre={abierto.usuario.username}
          explicacion="No se puede deshacer. Si solo quieres que no entre, desactívalo."
          eliminando={eliminarM.isPending}
          error={eliminarM.error}
          onCancelar={() => setAbierto(null)}
          onEliminar={() => eliminarM.mutate(abierto.usuario)}
        />
      )}
    </div>
  );
}
