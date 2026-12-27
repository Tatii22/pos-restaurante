package com.pos.integration;

import com.pos.entity.Categoria;
import com.pos.entity.EstadoTurno;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.ProductoRepository;
import com.pos.repository.RolRepository;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.UsuarioRepository;
import com.pos.security.JwtUtil;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 401 solo sin sesión válida; un rol autenticado sin permiso recibe 403 (con el
 * cuerpo JSON del handler propio). Rutas inexistentes: 404. El DOMI solo ve
 * domicilios del turno abierto.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class SeguridadRolesIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JwtUtil jwtUtil;
    @Autowired private RolRepository rolRepository;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private CategoriaRepository categoriaRepository;
    @Autowired private ProductoRepository productoRepository;
    @Autowired private TurnoCajaRepository turnoCajaRepository;

    private String caja;
    private String domi;
    private String mesero;
    private String admin;
    private Long productoId;

    @BeforeEach
    void setUp() {
        caja = crearUsuario("caja_", "CAJA");
        domi = crearUsuario("domi_", "DOMI");
        mesero = crearUsuario("mesero_", "MESERO");
        admin = crearUsuario("admin_", "ADMIN");

        Categoria categoria = categoriaRepository.save(Categoria.builder()
                .nombre("Bebidas " + sufijo()).activa(true).build());
        productoId = productoRepository.save(Producto.builder()
                .nombre("Limonada").precio(new BigDecimal("8000.00")).activo(true)
                .categoria(categoria).tipoVenta(TipoVentaProducto.SIEMPRE_DISPONIBLE).build()).getId();

        turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(LocalDateTime.now())
                .montoInicial(new BigDecimal("50000.00"))
                .totalVentas(BigDecimal.ZERO)
                .totalGastos(BigDecimal.ZERO)
                .numeroTurno(1)
                .estado(EstadoTurno.ABIERTO)
                .usuario(usuarioRepository.findByUsername(caja).orElseThrow())
                .build());
    }

    // ─── 401 vs 403 ─────────────────────────────────────────────────

    @Test
    void domiConTokenValidoRecibe403EnPendientesDeMeseros() throws Exception {
        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes").header("Authorization", bearer(domi)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    }

    @Test
    void meseroConTokenValidoRecibe403EnMeserosTemporalesYFiados() throws Exception {
        mockMvc.perform(get("/api/v1/meseros-temporales").header("Authorization", bearer(mesero)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
        mockMvc.perform(get("/api/v1/fiados/clientes").header("Authorization", bearer(mesero)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    }

    @Test
    void cajaConTokenValidoRecibe403EnReportes() throws Exception {
        mockMvc.perform(get("/api/v1/reportes/ventas")
                        .param("fechaInicio", "2026-01-01").param("fechaFin", "2026-01-31")
                        .header("Authorization", bearer(caja)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));
    }

    @Test
    void sinTokenOTokenInvalidoRecibe401() throws Exception {
        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes").header("Authorization", "Bearer no-es-un-jwt"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void adminNoVeNiModificaElInventarioDelDia() throws Exception {
        mockMvc.perform(get("/api/v1/inventario-diario").header("Authorization", bearer(admin)))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/inventario-diario")
                        .param("productoId", String.valueOf(productoId)).param("stockInicial", "10")
                        .header("Authorization", bearer(admin)))
                .andExpect(status().isForbidden());
    }

    // ─── 404 ────────────────────────────────────────────────────────

    @Test
    void rutaInexistenteDevuelve404() throws Exception {
        mockMvc.perform(get("/api/v1/no-existe").header("Authorization", bearer(admin)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
    }

    // ─── DOMI solo ve domicilios ────────────────────────────────────

    @Test
    void domiNoVeVentasDeCajaEnElListado() throws Exception {
        ventaLocal();

        mockMvc.perform(get("/api/v1/ventas").with(user(caja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(1));

        // Aunque pida LOCAL explícitamente, el DOMI solo recibe DOMICILIO
        mockMvc.perform(get("/api/v1/ventas").param("tipoVenta", "LOCAL").with(user(domi).roles("DOMI")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(0));
        mockMvc.perform(get("/api/v1/ventas").with(user(domi).roles("DOMI")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].tipoVenta", everyItem(is("DOMICILIO"))));
    }

    @Test
    void domiNoPuedeAbrirNiReimprimirUnaVentaDeCaja() throws Exception {
        Long id = ventaLocal();

        mockMvc.perform(get("/api/v1/ventas/{id}", id).with(user(domi).roles("DOMI")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/ventas/{id}/reimprimir-factura", id).with(user(domi).roles("DOMI")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/ventas/{id}", id).with(user(caja).roles("CAJA")))
                .andExpect(status().isOk());
    }

    private Long ventaLocal() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/ventas")
                        .with(user(caja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tipoVenta": "LOCAL",
                                  "formaPago": "EFECTIVO",
                                  "pagoEfectivo": 8000,
                                  "pagoTransferencia": 0,
                                  "detalles": [ { "productoId": %d, "cantidad": 1 } ]
                                }
                                """.formatted(productoId)))
                .andExpect(status().isOk())
                .andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private String bearer(String username) {
        return "Bearer " + jwtUtil.generateToken(username);
    }

    private String crearUsuario(String prefijo, String rol) {
        String username = prefijo + sufijo();
        Rol r = rolRepository.findByNombre(rol)
                .orElseGet(() -> rolRepository.save(Rol.builder().nombre(rol).build()));
        usuarioRepository.save(Usuario.builder()
                .username(username).password("123").rol(r).activo(true).build());
        return username;
    }

    private static String sufijo() {
        return UUID.randomUUID().toString().substring(0, 8);
    }
}
