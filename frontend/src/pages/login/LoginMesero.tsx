import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Delete, UserRound } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { EmptyState, ErrorState, LoadingState } from "../../shared/EstadosVista";
import type { MeseroLoginOpcion } from "../../shared/types";

const LARGO_PIN = 4;
const TECLAS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

type Props = {
  /** Recibe el JWT y termina el inicio de sesión (perfil, store y navegación). */
  onToken: (token: string) => Promise<void>;
  onVolver: () => void;
};

/** Login de meseros del día: elegir el nombre y escribir el PIN de 4 dígitos. */
export function LoginMesero({ onToken, onVolver }: Props) {
  const [mesero, setMesero] = useState<MeseroLoginOpcion | null>(null);
  const [pin, setPin] = useState("");

  const meserosQ = useQuery({
    queryKey: ["meseros-turno-login"],
    queryFn: () => posApi.getMeserosTurno(),
    refetchOnWindowFocus: true,
    retry: false
  });

  const loginM = useMutation({
    mutationFn: async (valor: string) => {
      const { token } = await posApi.loginMesero(mesero!.id, valor);
      await onToken(token);
    },
    onError: () => setPin("")
  });

  function tecla(valor: string) {
    if (loginM.isPending || pin.length >= LARGO_PIN) return;
    loginM.reset();
    const siguiente = pin + valor;
    setPin(siguiente);
    // Al completar los 4 dígitos se intenta entrar sin botón extra
    if (siguiente.length === LARGO_PIN) loginM.mutate(siguiente);
  }

  if (!mesero) {
    const meseros = meserosQ.data ?? [];
    return (
      <div className="grid gap-3">
        <button className="btn-ghost inline-flex min-h-[44px] items-center gap-2 justify-self-start" onClick={onVolver}>
          <ArrowLeft size={18} />
          Volver
        </button>
        <h2 className="text-lg font-semibold text-pos-forest">¿Quién eres?</h2>
        {meserosQ.isLoading ? (
          <LoadingState label="Cargando meseros del turno…" />
        ) : meserosQ.isError ? (
          <ErrorState error={meserosQ.error} />
        ) : meseros.length === 0 ? (
          <EmptyState
            icon={UserRound}
            message="La caja aún no ha abierto turno."
            action={
              <p className="text-xs">Si ya lo abrió, pide que te agreguen como mesero del día.</p>
            }
          />
        ) : (
          <ul className="grid gap-2">
            {meseros.map((m) => (
              <li key={m.id}>
                <button
                  className="btn-soft flex min-h-[56px] w-full items-center gap-3 text-left text-lg"
                  onClick={() => {
                    setMesero(m);
                    setPin("");
                    loginM.reset();
                  }}
                >
                  <UserRound size={18} aria-hidden="true" />
                  {m.nombre}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <button
        className="btn-ghost inline-flex min-h-[44px] items-center gap-2 justify-self-start"
        onClick={() => {
          setMesero(null);
          setPin("");
          loginM.reset();
        }}
        disabled={loginM.isPending}
      >
        <ArrowLeft size={18} />
        Cambiar de mesero
      </button>
      <div className="text-center">
        <h2 className="text-lg font-semibold text-pos-forest">Hola, {mesero.nombre}</h2>
        <p className="text-sm text-pos-muted">Escribe tu PIN de 4 dígitos</p>
      </div>

      <div className="flex justify-center gap-3" aria-label={`PIN: ${pin.length} de ${LARGO_PIN} dígitos`} role="status">
        {Array.from({ length: LARGO_PIN }, (_, i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full border-2 border-pos-forest ${i < pin.length ? "bg-pos-forest" : ""}`}
          />
        ))}
      </div>

      {loginM.isPending && <p className="text-center text-sm text-pos-muted">Ingresando…</p>}
      {loginM.isError && <ErrorState error={loginM.error} />}

      <div className="grid grid-cols-3 gap-2">
        {TECLAS.map((k) => (
          <button key={k} className="btn-ghost min-h-[56px] text-xl font-semibold" onClick={() => tecla(k)}>
            {k}
          </button>
        ))}
        <span />
        <button className="btn-ghost min-h-[56px] text-xl font-semibold" onClick={() => tecla("0")}>
          0
        </button>
        <button
          className="btn-ghost inline-flex min-h-[56px] items-center justify-center"
          aria-label="Borrar último dígito"
          onClick={() => setPin((p) => p.slice(0, -1))}
          disabled={loginM.isPending}
        >
          <Delete size={18} />
        </button>
      </div>
    </div>
  );
}
