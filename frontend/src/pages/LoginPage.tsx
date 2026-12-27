import { FormEvent, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { posApi } from "../shared/api/posApi";
import { useAuthStore } from "../shared/store/authStore";
import { getErrorMessageExcept, getFieldError, normalizeRole } from "../shared/utils";
import { ErrorState, FieldError } from "../shared/EstadosVista";
import { UserRound } from "lucide-react";
import { LoginMesero } from "./login/LoginMesero";

export function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [modoMesero, setModoMesero] = useState(false);
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();

  /** Con el token ya emitido: carga el perfil, guarda la sesión y entra. */
  async function completarLogin(token: string) {
    localStorage.setItem("pos_token", token);
    const me = await posApi.me();
    const role = normalizeRole(me.roles);
    setAuth({ token, username: me.username, role });
    navigate(role === "ADMIN" ? "/dashboard" : "/ventas", { replace: true });
  }

  const mutation = useMutation({
    mutationFn: async () => {
      const login = await posApi.login(username, password);
      await completarLogin(login.token);
    }
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    mutation.mutate();
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="card w-full max-w-md p-6">
        <div className="flex items-center justify-center gap-3 mb-1">
          <img src="/images/logo.png" alt="MentaPOS" className="h-8 w-8" />
          <h1 className="text-2xl font-bold">
            <span className="text-pos-text">Menta</span>
            <span className="text-pos-forest">POS</span>
          </h1>
        </div>
        {modoMesero ? (
          <div className="mt-4">
            <LoginMesero onToken={completarLogin} onVolver={() => setModoMesero(false)} />
          </div>
        ) : (
        <>
        <p className="mb-4 text-sm text-pos-muted">Inicia sesión con tu usuario</p>
        <form onSubmit={onSubmit} className="grid gap-3">
          <label className="label">
            Usuario
            <input
              className="input mt-1"
              aria-describedby="login-username-error"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <FieldError id="login-username-error" message={getFieldError(mutation.error, "username")} />
          </label>
          <label className="label">
            Contraseña
            <input
              className="input mt-1"
              type="password"
              value={password}
              aria-describedby="login-password-error"
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <FieldError id="login-password-error" message={getFieldError(mutation.error, "password")} />
          </label>
          <button className="btn-primary mt-2" aria-busy={mutation.isPending} disabled={mutation.isPending}>
            {mutation.isPending ? "Ingresando…" : "Ingresar"}
          </button>
        </form>
        {mutation.isError && (
          <ErrorState className="mt-3" message={getErrorMessageExcept(mutation.error, ["username", "password"])} />
        )}
        <div className="mt-4 border-t border-pos-border pt-4">
          <button
            className="btn-soft inline-flex min-h-[48px] w-full items-center justify-center gap-2"
            onClick={() => setModoMesero(true)}
          >
            <UserRound size={18} />
            Soy mesero
          </button>
        </div>
        </>
        )}
      </div>
    </div>
  );
}
