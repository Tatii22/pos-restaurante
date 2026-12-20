package com.pos.integration;

import com.pos.entity.AuditEvent;
import com.pos.entity.CanalVenta;
import com.pos.entity.Categoria;
import com.pos.entity.EstadoEntregaCaja;
import com.pos.entity.EstadoTurno;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.repository.AuditEventRepository;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.ProductoRepository;
import com.pos.repository.RolRepository;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.UsuarioRepository;
import com.pos.repository.VentaRepository;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Meseros temporales: la caja los crea durante el turno con un nombre, entran
 * con un PIN de 4 dígitos y pierden el acceso al cerrar el turno.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class MeseroTemporalIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private RolRepository rolRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private CategoriaRepository categoriaRepository;

    @Autowired
    private ProductoRepository productoRepository;

    @Autowired
    private TurnoCajaRepository turnoCajaRepository;

    @Autowired
    private VentaRepository ventaRepository;

    @Autowired
    private AuditEventRepository auditEventRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    private String usernameCaja;
    private Usuario caja;
    private Long productoId;
    private TurnoCaja turno;

    @BeforeEach
    void setUp() {
        usernameCaja = "caja_" + sufijo();
        caja = usuarioRepository.save(Usuario.builder()
                .username(usernameCaja)
                .password("123")
                .rol(rol("CAJA"))
                .activo(true)
                .build());
        rol("MESERO");

        Categoria categoria = categoriaRepository.save(Categoria.builder()
                .nombre("Bebidas " + sufijo())
                .activa(true)
                .build());
        productoId = productoRepository.save(Producto.builder()
                .nombre("Limonada")
                .precio(new BigDecimal("15000.00"))
                .activo(true)
                .categoria(categoria)
                .tipoVenta(TipoVentaProducto.SIEMPRE_DISPONIBLE)
                .build()).getId();

        turno = abrirTurno();
    }

    // ─── Creación y login ───────────────────────────────────────────

    @Test
    void cajaCreaTemporalYEsteEntraConSuPin() throws Exception {
        MvcResult creado = crear("Juan")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Juan"))
                .andExpect(jsonPath("$.pin").value(matchesPattern("\\d{4}")))
                .andReturn();
        Long id = idDe(creado);
        String pin = leer(creado, "$.pin");

        Usuario mesero = usuarioRepository.findById(id).orElseThrow();
        assertThat(mesero.esTemporal()).isTrue();
        assertThat(mesero.getActivo()).isTrue();
        assertThat(mesero.getRol().getNombre()).isEqualTo("MESERO");
        assertThat(mesero.getUsername()).isEqualTo("mt-" + turno.getId() + "-juan");
        assertThat(mesero.getTurno().getId()).isEqualTo(turno.getId());
        assertThat(mesero.getPassword()).isNotEqualTo(pin);
        assertThat(passwordEncoder.matches(pin, mesero.getPassword())).isTrue();

        mockMvc.perform(get("/api/v1/auth/meseros-turno"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(id))
                .andExpect(jsonPath("$[0].nombre").value("Juan"))
                .andExpect(jsonPath("$[0].pin").doesNotExist());

        String token = login(id, pin);
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(mesero.getUsername()))
                .andExpect(jsonPath("$.nombre").value("Juan"))
                .andExpect(jsonPath("$.temporal").value(true))
                .andExpect(jsonPath("$.roles[0]").value("ROLE_MESERO"));

        assertThat(eventos("MESERO_TEMPORAL_CREADO")).hasSize(1);
    }

    @Test
    void pinIncorrectoDa401YCincoFallosBloquean() throws Exception {
        MvcResult creado = crear("Ana").andExpect(status().isOk()).andReturn();
        Long id = idDe(creado);
        String pin = leer(creado, "$.pin");
        String incorrecto = pinDistinto(pin);

        loginMesero(id, incorrecto)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.message").value("PIN incorrecto. Te quedan 4 intentos"));
        for (int i = 0; i < 3; i++) {
            loginMesero(id, incorrecto).andExpect(status().isUnauthorized());
        }
        loginMesero(id, incorrecto)
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message").value(containsString("Demasiados intentos")));

        // Bloqueado: ni el PIN correcto entra
        loginMesero(id, pin).andExpect(status().isTooManyRequests());

        mockMvc.perform(get("/api/v1/meseros-temporales").with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].bloqueado").value(true));

        // Regenerar el PIN desbloquea; el anterior deja de servir
        String nuevoPin = leer(mockMvc.perform(post("/api/v1/meseros-temporales/{id}/regenerar-pin", id)
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pin").value(matchesPattern("\\d{4}")))
                .andReturn(), "$.pin");

        if (!nuevoPin.equals(pin)) {
            loginMesero(id, pin).andExpect(status().isUnauthorized());
        }
        login(id, nuevoPin);
        assertThat(eventos("MESERO_TEMPORAL_PIN_REGENERADO")).hasSize(1);
    }

    @Test
    void nombreDuplicadoEnElTurnoEsError() throws Exception {
        crear("Juan").andExpect(status().isOk());

        crear("  JUAN ")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Ya hay un mesero llamado JUAN en este turno. Usa otro nombre"));
    }

    @Test
    void sinTurnoAbiertoNoSeCreaYElLoginNoListaNada() throws Exception {
        crear("Juan").andExpect(status().isOk());
        turno.setEstado(EstadoTurno.CERRADO);
        turnoCajaRepository.saveAndFlush(turno);

        crear("Pedro")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Abre el turno antes de agregar meseros"));

        mockMvc.perform(get("/api/v1/auth/meseros-turno"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void soloLaCajaGestionaTemporales() throws Exception {
        for (String rol : List.of("DOMI", "MESERO", "ADMIN")) {
            mockMvc.perform(post("/api/v1/meseros-temporales")
                            .with(user("otro_" + sufijo()).roles(rol))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{ \"nombre\": \"Juan\" }"))
                    .andExpect(status().isForbidden());
        }
    }

    @Test
    void cajaNoTocaMeserosFijosYAdminNoEditaTemporales() throws Exception {
        Usuario fijo = usuarioRepository.save(Usuario.builder()
                .username("mesero_" + sufijo())
                .password(passwordEncoder.encode("clave123"))
                .rol(rol("MESERO"))
                .activo(true)
                .build());

        mockMvc.perform(post("/api/v1/meseros-temporales/{id}/desactivar", fijo.getId())
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Los meseros fijos los gestiona el administrador"));

        Long temporalId = idDe(crear("Juan").andExpect(status().isOk()).andReturn());
        String admin = "admin_" + sufijo();
        usuarioRepository.save(Usuario.builder().username(admin).password("x").rol(rol("ADMIN")).activo(true).build());

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .delete("/api/v1/usuarios/{id}", temporalId)
                        .with(user(admin).roles("ADMIN")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Los meseros temporales los gestiona la caja"));

        mockMvc.perform(get("/api/v1/usuarios").with(user(admin).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == %d)].temporal".formatted(temporalId)).value(true))
                .andExpect(jsonPath("$[?(@.id == %d)].nombreVisible".formatted(temporalId)).value("Juan"))
                .andExpect(jsonPath("$[?(@.id == %d)].turnoId".formatted(temporalId)).value(turno.getId().intValue()));
    }

    // ─── Ventas y confirmación ──────────────────────────────────────

    @Test
    void temporalVendeYLaCajaConfirmaIgualQueConUnFijo() throws Exception {
        MvcResult creado = crear("Juan").andExpect(status().isOk()).andReturn();
        String token = login(idDe(creado), leer(creado, "$.pin"));

        Long ventaId = idDe(mockMvc.perform(post("/api/v1/ventas")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoVenta(0, 15000)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canalVenta").value("MESERO"))
                .andExpect(jsonPath("$.estadoEntregaCaja").value("PENDIENTE"))
                .andExpect(jsonPath("$.usuarioNombre").value("Juan"))
                .andExpect(jsonPath("$.usuarioTemporal").value(true))
                .andReturn());

        mockMvc.perform(get("/api/v1/ventas/mis-pedidos").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.transferenciaPorVerificar").value(15000));

        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes").with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nombre").value("Juan"))
                .andExpect(jsonPath("$[0].temporal").value(true))
                .andExpect(jsonPath("$[0].totalTransferencia").value(15000))
                .andExpect(jsonPath("$[0].ventas").doesNotExist());

        mockMvc.perform(get("/api/v1/meseros-temporales").with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].ventasPendientes").value(1));

        cerrarTurno(100000, 15000)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "No puedes cerrar turno. Pendientes por confirmar: Juan (temporal) (1 venta: $0 efectivo, $15.000 transferencia)"));

        confirmar(ventaId).andExpect(status().isOk()).andExpect(jsonPath("$.confirmadas").value(1));
        assertThat(ventaRepository.findById(ventaId).orElseThrow().getEstadoEntregaCaja())
                .isEqualTo(EstadoEntregaCaja.ENTREGADO);
    }

    @Test
    void temporalActivoSinVentasApareceEnElResumenAlDia() throws Exception {
        Long id = idDe(crear("Marta").andExpect(status().isOk()).andReturn());

        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes").with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].usuarioId").value(id))
                .andExpect(jsonPath("$[0].nombre").value("Marta"))
                .andExpect(jsonPath("$[0].temporal").value(true))
                .andExpect(jsonPath("$[0].activo").value(true))
                .andExpect(jsonPath("$[0].cantidadVentas").value(0));

        cerrarTurno(100000, 0).andExpect(status().isOk());
    }

    @Test
    void temporalDesactivadoConPendientesSigueApareciendoYSePuedeConfirmar() throws Exception {
        MvcResult creado = crear("Luis").andExpect(status().isOk()).andReturn();
        Long id = idDe(creado);
        String token = login(id, leer(creado, "$.pin"));

        Long ventaId = idDe(mockMvc.perform(post("/api/v1/ventas")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoVenta(15000, 0)))
                .andExpect(status().isOk())
                .andReturn());

        mockMvc.perform(post("/api/v1/meseros-temporales/{id}/desactivar", id)
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isNoContent());
        // Idempotente
        mockMvc.perform(post("/api/v1/meseros-temporales/{id}/desactivar", id)
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isNoContent());
        assertThat(eventos("MESERO_TEMPORAL_DESACTIVADO")).hasSize(1);

        // Ya no entra ni aparece en el login, y su token deja de valer
        mockMvc.perform(get("/api/v1/auth/meseros-turno"))
                .andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes").with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].nombre").value("Luis"))
                .andExpect(jsonPath("$[0].activo").value(false))
                .andExpect(jsonPath("$[0].cantidadVentas").value(1));

        mockMvc.perform(get("/api/v1/ventas/meseros/{id}/pendientes", id).with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ventas[0].id").value(ventaId));

        confirmar(ventaId).andExpect(status().isOk()).andExpect(jsonPath("$.confirmadas").value(1));
    }

    // ─── Cierre de turno ────────────────────────────────────────────

    @Test
    void alCerrarElTurnoLosTemporalesQuedanInactivosYSuJwtDejaDeFuncionar() throws Exception {
        MvcResult juan = crear("Juan").andExpect(status().isOk()).andReturn();
        crear("Pedro").andExpect(status().isOk());
        String token = login(idDe(juan), leer(juan, "$.pin"));

        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        cerrarTurno(100000, 0).andExpect(status().isOk());

        List<Usuario> temporales = usuarioRepository.findByTurnoAndTemporalTrueOrderByIdAsc(turno);
        assertThat(temporales).hasSize(2).allMatch(u -> !u.getActivo());
        assertThat(eventos("MESERO_TEMPORAL_DESACTIVADO"))
                .hasSize(2)
                .allMatch(e -> "Cierre de turno".equals(e.getReason()));

        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));

        loginMesero(idDe(juan), leer(juan, "$.pin"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void ventaDeCajaSigueSinMesero() throws Exception {
        mockMvc.perform(post("/api/v1/ventas")
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(cuerpoVenta(15000, 0)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.canalVenta").value(CanalVenta.CAJA.name()))
                .andExpect(jsonPath("$.usuarioNombre").value(usernameCaja))
                .andExpect(jsonPath("$.usuarioTemporal").value(false));
    }

    // ─── Helpers ────────────────────────────────────────────────────

    private ResultActions crear(String nombre) throws Exception {
        return mockMvc.perform(post("/api/v1/meseros-temporales")
                .with(user(usernameCaja).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{ \"nombre\": \"" + nombre + "\" }"));
    }

    private ResultActions loginMesero(Long id, String pin) throws Exception {
        return mockMvc.perform(post("/api/v1/auth/login-mesero")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{ \"usuarioId\": %d, \"pin\": \"%s\" }".formatted(id, pin)));
    }

    private String login(Long id, String pin) throws Exception {
        return leer(loginMesero(id, pin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").isNotEmpty())
                .andReturn(), "$.token");
    }

    private ResultActions confirmar(Long ventaId) throws Exception {
        return mockMvc.perform(post("/api/v1/ventas/meseros/confirmar")
                .with(user(usernameCaja).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{ \"ventaIds\": [" + ventaId + "] }"));
    }

    private ResultActions cerrarTurno(int efectivoContado, int transferencias) throws Exception {
        return mockMvc.perform(post("/api/v1/turnos/cerrar")
                .with(user(usernameCaja).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{ \"efectivoContado\": %d, \"transferenciasVerificadas\": %d }"
                        .formatted(efectivoContado, transferencias)));
    }

    private String cuerpoVenta(int efectivo, int transferencia) {
        return """
                {
                  "tipoVenta": "LOCAL",
                  "formaPago": "%s",
                  "pagoEfectivo": %d,
                  "pagoTransferencia": %d,
                  "detalles": [ { "productoId": %d, "cantidad": 1 } ]
                }
                """.formatted(efectivo > 0 ? "EFECTIVO" : "TRANSFERENCIA", efectivo, transferencia, productoId);
    }

    private List<AuditEvent> eventos(String tipo) {
        return auditEventRepository.findAll().stream()
                .filter(e -> tipo.equals(e.getEventType()))
                .toList();
    }

    private TurnoCaja abrirTurno() {
        return turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(LocalDateTime.now())
                .montoInicial(new BigDecimal("100000.00"))
                .totalVentas(BigDecimal.ZERO)
                .totalGastos(BigDecimal.ZERO)
                .numeroTurno(1)
                .estado(EstadoTurno.ABIERTO)
                .usuario(caja)
                .build());
    }

    private static String pinDistinto(String pin) {
        int n = (Integer.parseInt(pin) + 1) % 10_000;
        return String.format("%04d", n);
    }

    private static Long idDe(MvcResult result) throws Exception {
        Number id = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private static String leer(MvcResult result, String path) throws Exception {
        return com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), path);
    }

    private Rol rol(String nombre) {
        return rolRepository.findByNombre(nombre)
                .orElseGet(() -> rolRepository.save(Rol.builder().nombre(nombre).build()));
    }

    private static String sufijo() {
        return UUID.randomUUID().toString().substring(0, 8);
    }
}
