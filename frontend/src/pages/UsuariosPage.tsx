import { FormEvent, useMemo, useState } from "react";
import { Search, SquarePen, ToggleLeft, ToggleRight, Trash2, Users } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { getErrorMessageExcept, getFieldError } from "../shared/utils";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../shared/EstadosVista";

const CAMPOS_USUARIO = ["username", "password", "rol"];
import { CustomSelect } from "../shared/CustomSelect";
import { MeserosTemporalesLista } from "./usuarios/MeserosTemporalesLista";

type EditState = {
  id: number;
  username: string;
  rol: string;
  activo: boolean;
  password: string;
};

export function UsuariosPage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ username: "", password: "", rol: "CAJA" });
  const [buscar, setBuscar] = useState("");
  const [tipoLista, setTipoLista] = useState<"FIJOS" | "TEMPORALES">("FIJOS");
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState<EditState | null>(null);

  const usuariosQ = useQuery({
    queryKey: ["usuarios-admin"],
    queryFn: () => posApi.getUsuarios()
  });

  const createM = useMutation({
    mutationFn: () =>
      posApi.crearUsuario({
        username: form.username.trim(),
        password: form.password,
        rol: form.rol
      }),
    onSuccess: () => {
      setForm({ username: "", password: "", rol: "CAJA" });
      qc.invalidateQueries({ queryKey: ["usuarios-admin"] });
    }
  });

  const updateM = useMutation({
    mutationFn: (payload: EditState) =>
      posApi.actualizarUsuario(payload.id, {
        username: payload.username.trim(),
        rol: payload.rol,
        activo: payload.activo,
        password: payload.password.trim() ? payload.password : undefined
      }),
    onSuccess: () => {
      setEditOpen(false);
      setEdit(null);
      qc.invalidateQueries({ queryKey: ["usuarios-admin"] });
    }
  });

  const deleteM = useMutation({
    mutationFn: (id: number) => posApi.eliminarUsuario(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["usuarios-admin"] })
  });

  const usernameValido = form.username.trim().length >= 3 && form.username.trim().length <= 100;
  const passwordValida = form.password.length >= 6;

  const usuariosFiltrados = useMemo(() => {
    const term = buscar.trim().toLowerCase();
    const base = (usuariosQ.data || []).filter(
      (u) => u.rol !== "ADMIN" && !!u.temporal === (tipoLista === "TEMPORALES")
    );
    if (!term) return base;
    return base.filter(
      (u) =>
        u.username.toLowerCase().includes(term) ||
        (u.nombreVisible ?? "").toLowerCase().includes(term) ||
        String(u.id).includes(term) ||
        u.rol.toLowerCase().includes(term)
    );
  }, [usuariosQ.data, buscar, tipoLista]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!usernameValido || !passwordValida) return;
    createM.mutate();
  }

  function openEdit(u: { id: number; username: string; rol: string; activo: boolean }) {
    setEdit({
      id: u.id,
      username: u.username,
      rol: u.rol,
      activo: !!u.activo,
      password: ""
    });
    updateM.reset();
    setEditOpen(true);
  }

  const accionesPendientes = updateM.isPending || deleteM.isPending;

  function submitEdit(e: FormEvent) {
    e.preventDefault();
    if (!edit) return;
              const editUsernameValido = edit.username.trim().length >= 3 && edit.username.trim().length <= 100;
    if (!editUsernameValido) return;
    if (edit.password && edit.password.length < 6) return;
    updateM.mutate(edit);
  }

  return (
    <div className="grid gap-4">
      <h2 className="text-2xl font-semibold">Usuarios</h2>

      <form className="card grid gap-3 p-4 md:grid-cols-4" onSubmit={submit}>
        <label className="label">
          Usuario
          <input
            className="input mt-1"
            placeholder="ej: caja.noche"
            aria-describedby="usuario-username-error"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value.slice(0, 100) })}
            required
          />
          <FieldError
            id="usuario-username-error"
            message={form.username.length > 0 && !usernameValido ? "El usuario debe tener al menos 3 caracteres." : getFieldError(createM.error, "username")}
          />
        </label>

        <label className="label">
          Contraseña
          <input
            className="input mt-1"
            placeholder="Mínimo 6 caracteres"
            type="password"
            aria-describedby="usuario-password-error"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value.slice(0, 60) })}
            required
          />
          <FieldError
            id="usuario-password-error"
            message={form.password.length > 0 && !passwordValida ? "La contraseña debe tener al menos 6 caracteres." : getFieldError(createM.error, "password")}
          />
        </label>

        <label className="label">
          Rol
          <CustomSelect
            value={form.rol}
            onChange={(v) => setForm({ ...form, rol: v })}
            options={[
              { value: "CAJA", label: "CAJA" },
              { value: "DOMI", label: "DOMI" },
              { value: "MESERO", label: "MESERO" }
            ]}
            className="mt-1"
          />
          <FieldError id="usuario-rol-error" message={getFieldError(createM.error, "rol")} />
        </label>

        <div className="flex items-end">
          <button className="btn-primary w-full" aria-busy={createM.isPending} disabled={createM.isPending || !usernameValido || !passwordValida}>
            {createM.isPending ? "Guardando…" : "Crear usuario"}
          </button>
        </div>
        {createM.isError && (
          <ErrorState className="md:col-span-4" message={getErrorMessageExcept(createM.error, CAMPOS_USUARIO)} />
        )}
      </form>

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="inline-flex rounded-xl border border-pos-border p-1" role="group" aria-label="Tipo de usuarios">
          {(["FIJOS", "TEMPORALES"] as const).map((tipo) => (
            <button
              key={tipo}
              type="button"
              aria-pressed={tipoLista === tipo}
              className={`pulsable min-h-[40px] rounded-lg px-3 text-sm font-semibold ${
                tipoLista === tipo ? "bg-pos-accentSoft text-pos-forest" : "text-pos-muted hover:bg-pos-bg"
              }`}
              onClick={() => setTipoLista(tipo)}
            >
              {tipo === "FIJOS" ? "Fijos" : "Temporales"}
            </button>
          ))}
        </div>
        <input
          className="input max-w-md"
          placeholder="Buscar usuario por id, nombre o rol..."
          value={buscar}
          onChange={(e) => setBuscar(e.target.value.slice(0, 40))}
          maxLength={40}
        />
      </div>

      {tipoLista === "TEMPORALES" ? (
        usuariosQ.isSuccess && <MeserosTemporalesLista usuarios={usuariosFiltrados} buscando={!!buscar.trim()} />
      ) : (
      <>
      <div className="card p-3 md:hidden">
        <div className="grid gap-2">
          {usuariosFiltrados.map((u) => (
            <div key={u.id} className="rounded-xl border border-pos-border p-3">
              <p className="font-semibold">{u.username}</p>
              <p className="text-xs text-pos-muted">ID: {u.id}</p>
              <p className="text-sm">Rol: {u.rol}</p>
              <p className="text-sm">Estado: {u.activo ? "Activo" : "Inactivo"}</p>
              <div className="mt-2 flex items-center gap-1">
                <button
                  className="btn-ghost inline-flex h-7 w-7 items-center justify-center p-0"
                  title="Editar usuario"
                  aria-label="Editar usuario"
                  onClick={() => openEdit(u)}
                  disabled={u.rol === "ADMIN"}
                >
                  <SquarePen size={18} />
                </button>
                <button
                  className="btn-ghost inline-flex h-7 w-7 items-center justify-center p-0"
                  title={u.activo ? "Desactivar usuario" : "Activar usuario"}
                  aria-label={u.activo ? "Desactivar usuario" : "Activar usuario"}
                  onClick={() =>
                    updateM.mutate({
                      id: u.id,
                      username: u.username,
                      rol: u.rol,
                      activo: !u.activo,
                      password: ""
                    })
                  }
                  disabled={u.rol === "ADMIN" || accionesPendientes}
                >
                  {u.activo ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                </button>
                <button
                  className="btn-ghost inline-flex h-7 w-7 items-center justify-center p-0 text-pos-danger hover:bg-pos-dangerSoft"
                  title="Eliminar usuario"
                  aria-label="Eliminar usuario"
                  onClick={() => deleteM.mutate(u.id)}
                  disabled={u.rol === "ADMIN" || accionesPendientes}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-pos-bg">
            <tr>
              <th className="pl-6 pr-4 py-3 text-left text-xs font-semibold uppercase text-pos-muted">ID</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase text-pos-muted">Usuario</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-pos-muted">Rol</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-pos-muted">Estado</th>
              <th className="pl-4 pr-6 py-3 text-center text-xs font-semibold uppercase text-pos-muted">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {usuariosFiltrados.map((u) => (
              <tr key={u.id} className="border-t border-pos-border">
                <td className="py-4 pl-6 pr-4">{u.id}</td>
                <td className="py-4 px-4 truncate" title={u.username}>{u.username}</td>
                <td className="py-4 px-4 text-center">{u.rol}</td>
                <td className="py-4 px-4 text-center">{u.activo ? "Activo" : "Inactivo"}</td>
                <td className="py-4 pl-4 pr-6 text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-4">
                    <button
                      className="btn-ghost inline-flex h-7 w-7 items-center justify-center p-0"
                      title="Editar usuario"
                      aria-label="Editar usuario"
                      onClick={() => openEdit(u)}
                      disabled={u.rol === "ADMIN"}
                    >
                      <SquarePen size={18} />
                    </button>
                    <button
                      className="btn-ghost inline-flex h-7 w-7 items-center justify-center p-0"
                      title={u.activo ? "Desactivar usuario" : "Activar usuario"}
                      aria-label={u.activo ? "Desactivar usuario" : "Activar usuario"}
                      onClick={() =>
                        updateM.mutate({
                          id: u.id,
                          username: u.username,
                          rol: u.rol,
                          activo: !u.activo,
                          password: ""
                        })
                      }
                      disabled={u.rol === "ADMIN" || accionesPendientes}
                    >
                      {u.activo ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                    </button>
                    <button
                      className="btn-ghost inline-flex h-7 w-7 items-center justify-center p-0 text-pos-danger hover:bg-pos-dangerSoft"
                      title="Eliminar usuario"
                      aria-label="Eliminar usuario"
                      onClick={() => deleteM.mutate(u.id)}
                      disabled={u.rol === "ADMIN" || accionesPendientes}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      </>
      )}

      {usuariosQ.isLoading && <LoadingState label="Cargando usuarios…" />}
      {usuariosQ.isError && <ErrorState error={usuariosQ.error} />}
      {usuariosQ.isSuccess && tipoLista === "FIJOS" && usuariosFiltrados.length === 0 && (
        <div className="card">
          {buscar.trim() ? (
            <EmptyState icon={Search} message={`No hay usuarios que coincidan con "${buscar.trim()}".`} />
          ) : (
            <EmptyState icon={Users} message="Aún no hay usuarios de caja o domicilios. Crea uno con el formulario de arriba." />
          )}
        </div>
      )}

      {!editOpen && (updateM.isError || deleteM.isError) && (
        <ErrorState message={getErrorMessageExcept(updateM.error || deleteM.error, [])} />
      )}

      {editOpen && edit && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form className="card w-full max-w-xl grid gap-3 p-5" onSubmit={submitEdit}>
            <h3 className="text-lg font-semibold">Editar usuario</h3>
            <label className="label">
              Usuario
              <input
                className="input mt-1"
                aria-describedby="editar-username-error"
                value={edit.username}
                onChange={(e) => setEdit({ ...edit, username: e.target.value.slice(0, 100) })}
                required
              />
              <FieldError id="editar-username-error" message={getFieldError(updateM.error, "username")} />
            </label>
            <label className="label">
              Rol
              <CustomSelect
                value={edit.rol}
                onChange={(v) => setEdit({ ...edit, rol: v })}
                options={[
                  { value: "CAJA", label: "CAJA" },
                  { value: "DOMI", label: "DOMI" },
                  { value: "MESERO", label: "MESERO" }
                ]}
                className="mt-1"
              />
              <FieldError id="editar-rol-error" message={getFieldError(updateM.error, "rol")} />
            </label>
            <label className="label">
              Nueva contraseña (opcional)
              <input
                className="input mt-1"
                type="password"
                value={edit.password}
                onChange={(e) => setEdit({ ...edit, password: e.target.value.slice(0, 60) })}
                placeholder="Deja vacio para no cambiar"
                aria-describedby="editar-password-error"
              />
              <FieldError
                id="editar-password-error"
                message={edit.password && edit.password.length < 6 ? "La contraseña debe tener al menos 6 caracteres." : getFieldError(updateM.error, "password")}
              />
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={edit.activo}
                onChange={(e) => setEdit({ ...edit, activo: e.target.checked })}
              />
              Usuario activo
            </label>
            {updateM.isError && <ErrorState message={getErrorMessageExcept(updateM.error, CAMPOS_USUARIO)} />}
            <div className="mt-1 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => setEditOpen(false)}>
                Cancelar
              </button>
              <button className="btn-primary flex-1" aria-busy={updateM.isPending} disabled={updateM.isPending}>
                {updateM.isPending ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
