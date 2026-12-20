import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { useClienteAutocomplete } from "../../shared/ClienteSearch";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { getErrorMessageExcept, getFieldError, money } from "../../shared/utils";
import type { Cliente, ClienteSearch as ClienteSearchType } from "../../types";

// ─────────────────────────────────────────────────────────────────────────────
// FiadoClienteSelector
// Bloque de modo fiado en VentasPage.
// Dos modos en una misma UI:
//   1. Buscar cliente existente (input búsqueda + dropdown)
//   2. Crear nuevo directamente con inputs nombre + teléfono
// El modo 2 siempre es visible como fallback sin tener que buscar primero.
// ─────────────────────────────────────────────────────────────────────────────
export function FiadoClienteSelector({
  onSelect,
}: {
  onSelect: (cliente: Cliente) => void;
}) {
  const [tab, setTab] = useState<"buscar" | "nuevo">("buscar");

  // ── Tab "buscar" ──
  const [q, setQ] = useState("");
  const { results, loading } = useClienteAutocomplete(q);
  const [showDrop, setShowDrop] = useState(false);

  // ── Tab "nuevo" ──
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [error, setError] = useState<string | null>(null);

  const crearM = useMutation({
    mutationFn: () =>
      posApi.crearCliente({
        nombre: nombre.trim(),
        telefono: telefono.replace(/\D/g, ""),
      }),
    onSuccess: (data) => {
      onSelect(data);
    },
    onError: (err: unknown) => {
      const msg = getErrorMessageExcept(err, ["nombre", "telefono"]);
      setError(msg.toLowerCase().includes("duplicate") ? "Ya existe un cliente con ese teléfono" : msg);
    },
  });

  function handleCrear() {
    setError(null);
    const tel = telefono.replace(/\D/g, "");
    if (!nombre.trim()) { setError("El nombre es obligatorio"); return; }
    if (tel.length < 7 || tel.length > 15) { setError("El teléfono debe tener entre 7 y 15 dígitos"); return; }
    crearM.mutate();
  }

  function seleccionar(c: ClienteSearchType) {
    onSelect({
      id: c.id, nombre: c.nombre, telefono: c.telefono,
      activo: true, deudaTotal: c.deudaActual ?? 0, ventasPendientes: 0,
      direccionPredeterminada: c.direccionPredeterminada ?? undefined,
    });
  }

  return (
    <div className="space-y-2">
      {/* Tabs */}
      <div className="flex rounded-lg border border-pos-warning/30 overflow-hidden text-xs">
        <button
          className={`flex-1 py-1.5 font-medium transition-colors ${
            tab === "buscar" ? "bg-pos-warning text-white" : "bg-pos-card text-pos-warning hover:bg-pos-warningSoft"
          }`}
          onClick={() => setTab("buscar")}
        >
          Buscar cliente
        </button>
        <button
          className={`flex-1 py-1.5 font-medium transition-colors ${
            tab === "nuevo" ? "bg-pos-warning text-white" : "bg-pos-card text-pos-warning hover:bg-pos-warningSoft"
          }`}
          onClick={() => setTab("nuevo")}
        >
          Nuevo cliente
        </button>
      </div>

      {tab === "buscar" && (
        <div className="relative">
          <input
            className="input w-full"
            placeholder="Nombre o teléfono..."
            value={q}
            onChange={(e) => { setQ(e.target.value); setShowDrop(true); }}
            onFocus={() => q && setShowDrop(true)}
          />
          {loading && (
            <span className="absolute right-3 top-2.5 inline-block h-4 w-4 animate-spin rounded-full border-2 border-pos-border border-t-pos-warning" />
          )}
          {showDrop && results.length > 0 && (
            <div className="absolute z-20 mt-1 w-full rounded-lg border border-pos-border bg-pos-card shadow-lg max-h-52 overflow-auto">
              {results.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onMouseDown={(e) => { e.preventDefault(); seleccionar(c); setShowDrop(false); setQ(""); }}
                  className="w-full px-3 py-2 text-left hover:bg-pos-warningSoft text-sm"
                >
                  <p className="font-semibold">{c.nombre}</p>
                  <div className="flex justify-between text-xs text-pos-muted">
                    <span>{c.telefono}</span>
                    {c.tieneDeuda && (
                      <span className="font-medium text-pos-danger">Debe {money.format(c.deudaActual)}</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
          {showDrop && !loading && results.length === 0 && q.trim() && (
            <div className="absolute z-20 mt-1 w-full rounded-lg border border-pos-border bg-pos-card p-3 shadow-lg text-sm text-pos-muted">
              Sin resultados.
              <button
                type="button"
                className="ml-2 text-pos-warning underline text-xs"
                onMouseDown={(e) => { e.preventDefault(); setTab("nuevo"); setShowDrop(false); }}
              >
                Crear nuevo
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "nuevo" && (
        <div className="space-y-2">
          <label className="label text-xs">
            Nombre *
            <input
              className="input mt-0.5 w-full"
              value={nombre}
              onChange={(e) => setNombre(e.target.value.slice(0, 100))}
              placeholder="Ej: Juan Pérez"
              autoFocus
              maxLength={100}
              aria-describedby="fiado-nuevo-nombre-error"
            />
            <FieldError id="fiado-nuevo-nombre-error" message={getFieldError(crearM.error, "nombre")} />
          </label>
          <label className="label text-xs">
            Teléfono *
            <input
              className="input mt-0.5 w-full"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value.replace(/\D/g, "").slice(0, 15))}
              placeholder="Ej: 3001234567"
              inputMode="numeric"
              maxLength={15}
              aria-describedby="fiado-nuevo-telefono-error"
            />
            <FieldError id="fiado-nuevo-telefono-error" message={getFieldError(crearM.error, "telefono")} />
          </label>
          {error && <ErrorState message={error} className="text-xs" />}
          <button
            className="btn-primary w-full text-sm"
            disabled={!nombre.trim() || telefono.replace(/\D/g, "").length < 7 || crearM.isPending}
            onClick={handleCrear}
          >
            {crearM.isPending ? "Guardando…" : "Crear y seleccionar"}
          </button>
        </div>
      )}
    </div>
  );
}
