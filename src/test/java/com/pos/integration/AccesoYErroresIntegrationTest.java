package com.pos.integration;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Sesiones, permisos por rol, CORS y errores previsibles con un mensaje claro (nunca un 500). */
class AccesoYErroresIntegrationTest extends EscenarioPos {

    // ─── Sesiones ───────────────────────────────────────────────────

    @Test
    void elMeseroTemporalNoEntraPorElLoginNormal() throws Exception {
        String pin = leer(crear("/meseros-temporales", caja, "{ \"nombre\": \"Juan\" }").andExpect(status().isOk()), "$.pin");
        login("mt-" + turno.getId() + "-juan", pin).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Usuario o contrasena incorrectos"))
                .andExpect(jsonPath("$.token").doesNotExist());
    }

    @Test
    void regenerarElPinCierraLaSesionAbierta() throws Exception {
        ResultActions creado = crear("/meseros-temporales", caja, "{ \"nombre\": \"Juan\" }").andExpect(status().isOk());
        long id = id(creado);
        String token = leer(crear("/auth/login-mesero", null, "{ \"usuarioId\": %d, \"pin\": \"%s\" }"
                .formatted(id, (String) leer(creado, "$.pin"))).andExpect(status().isOk()), "$.token");
        conToken("/ventas/mis-pedidos", token).andExpect(status().isOk());

        crear("/meseros-temporales/" + id + "/regenerar-pin", caja, null).andExpect(status().isOk());
        conToken("/ventas/mis-pedidos", token).andExpect(status().isUnauthorized());
    }

    @Test
    void cambiarLaContrasenaCierraLaSesionAbierta() throws Exception {
        String token = leer(login(caja.getUsername(), CLAVE).andExpect(status().isOk()), "$.token");
        conToken("/turnos/activo", token).andExpect(status().isOk());

        cambiar("/usuarios/" + caja.getId(), admin, """
                { "username": "%s", "password": "otraClave9", "rol": "CAJA", "activo": true }
                """.formatted(caja.getUsername())).andExpect(status().isOk());

        conToken("/turnos/activo", token).andExpect(status().isUnauthorized());
        String nuevo = leer(login(caja.getUsername(), "otraClave9").andExpect(status().isOk()), "$.token");
        conToken("/turnos/activo", nuevo).andExpect(status().isOk());
    }

    // ─── Permisos ───────────────────────────────────────────────────

    @Test
    void soloLaCajaVeElDineroDelTurnoActivo() throws Exception {
        ver("/turnos/activo", caja).andExpect(jsonPath("$.esperado").value(100000));
        for (var rol : new com.pos.entity.Usuario[]{mesero, domi}) {
            ver("/turnos/activo", rol).andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value(turno.getId()))
                    .andExpect(jsonPath("$.estado").value("ABIERTO"))
                    .andExpect(jsonPath("$.montoInicial").isEmpty())
                    .andExpect(jsonPath("$.esperado").isEmpty())
                    .andExpect(jsonPath("$.recaudoBruto").isEmpty())
                    .andExpect(jsonPath("$.gananciaNeta").isEmpty());
        }
    }

    @Test
    void elAdminPuedeImprimirUnCierreYElMeseroNo() throws Exception {
        crear("/turnos/999999/imprimir-cierre", admin, null).andExpect(status().isNotFound());
        crear("/turnos/999999/imprimir-cierre", mesero, null).andExpect(status().isForbidden());
    }

    @Test
    void elNavegadorDeUnOrigenPermitidoPasaElPreflight() throws Exception {
        preflight("http://localhost:5173").andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
        preflight("https://otro-sitio.com").andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
    }

    // ─── Errores previsibles ────────────────────────────────────────

    @Test
    void losErroresPrevisiblesTienenSuCodigo() throws Exception {
        ver("/reportes/turnos/999999", admin).andExpect(status().isNotFound());
        ver("/reportes/rentabilidad?fechaInicio=2026-12-31&fechaFin=2026-12-01", admin).andExpect(status().isBadRequest());
        enviar(patch(API + "/ventas"), caja, "{}").andExpect(status().isMethodNotAllowed());
        ver("/ventas?size=1000000", caja).andExpect(status().isOk()).andExpect(jsonPath("$.page.size").value(500));
    }

    @Test
    void losTextosYMontosQueNoCabenSeRechazanEnSuCampo() throws Exception {
        String largo = "x".repeat(300);
        crear("/fiados/clientes", caja, "{ \"nombre\": \"N\", \"telefono\": \"3000000001\", \"notas\": \"" + largo + "\" }")
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors.notas").exists());
        crear("/gastos-caja", caja, """
                { "descripcion": "%s", "montoEfectivo": 1, "montoTransferencia": 0, "tipoGastoId": %d }""".formatted(largo, tipoGastoId))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors.descripcion").exists());
        crear("/productos", admin, """
                { "nombre": "Z", "precio": 99999999999, "activo": true, "categoriaId": %d, "tipoVenta": "SIEMPRE_DISPONIBLE" }"""
                .formatted(categoriaId))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors.precio").exists());
    }

    @Test
    void unaCategoriaRepetidaAvisa() throws Exception {
        String categoria = "{ \"nombre\": \"%s\", \"activa\": true }";
        crear("/categorias", admin, categoria.formatted("Sopas QA")).andExpect(status().isOk());
        crear("/categorias", admin, categoria.formatted("SOPAS qa")).andExpect(status().isBadRequest());
    }

    // ─── Impresora ──────────────────────────────────────────────────

    @Test
    void siLaImpresoraFallaLaReimpresionLoDice() throws Exception {
        long venta = vender();
        doThrow(new IllegalStateException("sin impresora")).when(impresora).imprimirFactura(any());
        doThrow(new IllegalStateException("sin impresora")).when(impresora).imprimirTicketCocina(any());

        crear("/ventas/" + venta + "/reimprimir-factura", caja, null).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("La factura no se imprimió")));
        crear("/ventas/imprimir-cocina-preview", caja,
                "{ \"detalles\": [ { \"productoId\": %d, \"cantidad\": 1 } ] }".formatted(gaseosa))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.advertencia").value(containsString("La comanda no se imprimió")));
    }

    private ResultActions login(String usuario, String clave) throws Exception {
        return crear("/auth/login", null, "{ \"username\": \"%s\", \"password\": \"%s\" }".formatted(usuario, clave));
    }

    private ResultActions conToken(String ruta, String token) throws Exception {
        return enviar(get(API + ruta).header("Authorization", "Bearer " + token), null, null);
    }

    private ResultActions preflight(String origen) throws Exception {
        return enviar(options(API + "/ventas").header("Origin", origen)
                .header("Access-Control-Request-Method", "GET")
                .header("Access-Control-Request-Headers", "authorization"), null, null);
    }
}
