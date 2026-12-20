package com.pos.integration;

import com.pos.entity.AuditEvent;
import com.pos.entity.CanalVenta;
import com.pos.entity.Categoria;
import com.pos.entity.EstadoEntregaCaja;
import com.pos.entity.EstadoTurno;
import com.pos.entity.EstadoVenta;
import com.pos.entity.InventarioDiario;
import com.pos.entity.MenuDiario;
import com.pos.entity.MovimientoFinanciero;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.repository.AuditEventRepository;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.InventarioDiarioRepository;
import com.pos.repository.MenuDiarioRepository;
import com.pos.repository.MovimientoFinancieroRepository;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Ventas de mesero: nacen DESPACHADA y PENDIENTE de confirmar por la caja
 * (efectivo entregado y/o transferencia verificada), bloquean el cierre de turno
 * hasta confirmarse y el mesero solo ve lo suyo.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class VentaMeseroIntegrationTest {

    private static final int STOCK_INICIAL = 20;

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
    private MenuDiarioRepository menuDiarioRepository;

    @Autowired
    private InventarioDiarioRepository inventarioDiarioRepository;

    @Autowired
    private MovimientoFinancieroRepository movimientoFinancieroRepository;

    @Autowired
    private VentaRepository ventaRepository;

    @Autowired
    private AuditEventRepository auditEventRepository;

    private String usernameCaja;
    private String usernameJuan;
    private String usernamePedro;
    private Long productoMenuId;
    private Long inventarioId;
    private TurnoCaja turno;

    @BeforeEach
    void setUp() {
        Rol rolCaja = rol("CAJA");
        Rol rolMesero = rol("MESERO");

        usernameCaja = "caja_" + sufijo();
        usernameJuan = "juan_" + sufijo();
        usernamePedro = "pedro_" + sufijo();

        Usuario caja = usuario(usernameCaja, rolCaja);
        usuario(usernameJuan, rolMesero);
        usuario(usernamePedro, rolMesero);

        Categoria categoria = categoriaRepository.save(Categoria.builder()
                .nombre("Menu " + sufijo())
                .activa(true)
                .build());

        Producto productoMenu = productoRepository.save(Producto.builder()
                .nombre("Bandeja del dia")
                .precio(new BigDecimal("15000.00"))
                .activo(true)
                .categoria(categoria)
                .tipoVenta(TipoVentaProducto.MENU_DIARIO)
                .build());
        productoMenuId = productoMenu.getId();

        LocalDateTime ahora = LocalDateTime.now();
        LocalDate hoy = ahora.toLocalDate();

        turno = turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(ahora)
                .montoInicial(new BigDecimal("100000.00"))
                .totalVentas(BigDecimal.ZERO)
                .totalGastos(BigDecimal.ZERO)
                .numeroTurno(1)
                .estado(EstadoTurno.ABIERTO)
                .usuario(caja)
                .build());

        MenuDiario menu = menuDiarioRepository.findByFecha(hoy)
                .orElseGet(() -> menuDiarioRepository.save(MenuDiario.builder()
                        .fecha(hoy)
                        .usuario(caja)
                        .activo(true)
                        .build()));

        inventarioId = inventarioDiarioRepository.save(InventarioDiario.builder()
                .fecha(hoy)
                .producto(productoMenu)
                .menuDiario(menu)
                .stockInicial(STOCK_INICIAL)
                .stockActual(STOCK_INICIAL)
                .build()).getId();
    }

    // ─── Registro ───────────────────────────────────────────────────

    @Test
    void meseroVendeEnEfectivoTransferenciaYMixtoYTodasQuedanPendientes() throws Exception {
        Long efectivo = ventaMesero(usernameJuan, 15000, 0);
        Long transferencia = ventaMesero(usernameJuan, 0, 15000);
        Long mixto = ventaMesero(usernameJuan, 5000, 10000);

        for (Long id : List.of(efectivo, transferencia, mixto)) {
            Venta venta = ventaRepository.findById(id).orElseThrow();
            assertThat(venta.getEstado()).isEqualTo(EstadoVenta.DESPACHADA);
            assertThat(venta.getCanalVenta()).isEqualTo(CanalVenta.MESERO);
            assertThat(venta.getEstadoEntregaCaja()).isEqualTo(EstadoEntregaCaja.PENDIENTE);
            assertThat(venta.getUsuario().getUsername()).isEqualTo(usernameJuan);
        }

        assertThat(stockActual()).isEqualTo(STOCK_INICIAL - 3);
        assertThat(turnoCajaRepository.findById(turno.getId()).orElseThrow().getTotalVentas())
                .isEqualByComparingTo("45000");

        assertThat(movimientosDeVenta(efectivo)).containsExactly("EFECTIVO/15000");
        assertThat(movimientosDeVenta(transferencia)).containsExactly("TRANSFERENCIA/15000");
        assertThat(movimientosDeVenta(mixto)).containsExactlyInAnyOrder("EFECTIVO/5000", "TRANSFERENCIA/10000");
    }

    @Test
    void respuestaDeVentaMeseroIncluyeCanalEstadoEntregaYUsuario() throws Exception {
        registrar(usernameJuan, "MESERO", cuerpoVenta(15000, 0, ""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("DESPACHADA"))
                .andExpect(jsonPath("$.canalVenta").value("MESERO"))
                .andExpect(jsonPath("$.estadoEntregaCaja").value("PENDIENTE"))
                .andExpect(jsonPath("$.usuario").value(usernameJuan));
    }

    @Test
    void ventaDeCajaSigueConCanalCajaYSinEstadoDeEntrega() throws Exception {
        MvcResult result = registrar(usernameCaja, "CAJA", cuerpoVenta(15000, 0, ""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("DESPACHADA"))
                .andExpect(jsonPath("$.canalVenta").value("CAJA"))
                .andExpect(jsonPath("$.estadoEntregaCaja").doesNotExist())
                .andExpect(jsonPath("$.usuario").value(usernameCaja))
                .andReturn();

        Venta venta = ventaRepository.findById(idDe(result)).orElseThrow();
        assertThat(venta.getCanalVenta()).isEqualTo(CanalVenta.CAJA);
        assertThat(venta.getEstadoEntregaCaja()).isNull();

        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes")
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }

    // ─── Lo que el mesero no puede hacer ────────────────────────────

    @Test
    void meseroNoPuedeVenderADomicilio() throws Exception {
        registrar(usernameJuan, "MESERO", """
                {
                  "tipoVenta": "DOMICILIO",
                  "formaPago": "EFECTIVO",
                  "clienteNombre": "Ana",
                  "telefono": "3001112233",
                  "direccion": "Calle 1",
                  "pagoEfectivo": 0,
                  "pagoTransferencia": 0,
                  "detalles": [ { "productoId": %d, "cantidad": 1 } ]
                }
                """.formatted(productoMenuId))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El mesero solo puede registrar ventas en el local"));

        assertThat(stockActual()).isEqualTo(STOCK_INICIAL);
    }

    @Test
    void meseroNoPuedeFiar() throws Exception {
        registrar(usernameJuan, "MESERO",
                cuerpoVenta(0, 0, "\"fiado\": true, \"clienteNombre\": \"Ana Gomez\", \"telefono\": \"3001112233\","))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El mesero no puede registrar ventas fiadas"));
    }

    @Test
    void meseroNoPuedeDarDescuento() throws Exception {
        registrar(usernameJuan, "MESERO", cuerpoVenta(15000, 0, "\"descuentoPorcentaje\": 10,"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("El mesero no puede aplicar descuentos"));
    }

    @Test
    void meseroNoPuedeVerNiConfirmarPendientes() throws Exception {
        Long ventaId = ventaMesero(usernameJuan, 15000, 0);

        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes")
                        .with(user(usernameJuan).roles("MESERO")))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/ventas/meseros/confirmar")
                        .with(user(usernameJuan).roles("MESERO"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{ \"ventaIds\": [%d] }".formatted(ventaId)))
                .andExpect(status().isForbidden());

        assertThat(ventaRepository.findById(ventaId).orElseThrow().getEstadoEntregaCaja())
                .isEqualTo(EstadoEntregaCaja.PENDIENTE);
    }

    @Test
    void meseroSoloVeSusPropiasVentas() throws Exception {
        Long ventaJuan = ventaMesero(usernameJuan, 15000, 0);
        Long ventaPedro = ventaMesero(usernamePedro, 0, 15000);

        mockMvc.perform(get("/api/v1/ventas/mis-pedidos")
                        .with(user(usernamePedro).roles("MESERO")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ventas", hasSize(1)))
                .andExpect(jsonPath("$.ventas[0].id").value(ventaPedro));

        mockMvc.perform(get("/api/v1/ventas/{id}", ventaJuan)
                        .with(user(usernamePedro).roles("MESERO")))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/ventas")
                        .with(user(usernamePedro).roles("MESERO")))
                .andExpect(status().isForbidden());
    }

    @Test
    void cajaNoUsaMisPedidos() throws Exception {
        mockMvc.perform(get("/api/v1/ventas/mis-pedidos")
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isForbidden());
    }

    @Test
    void misPedidosMuestraTotalesPendientesYSigueMostrandoLasConfirmadas() throws Exception {
        Long efectivo = ventaMesero(usernameJuan, 15000, 0);
        ventaMesero(usernameJuan, 0, 15000);
        ventaMesero(usernameJuan, 5000, 10000);

        mockMvc.perform(get("/api/v1/ventas/mis-pedidos")
                        .with(user(usernameJuan).roles("MESERO")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.efectivoPorEntregar").value(20000))
                .andExpect(jsonPath("$.transferenciaPorVerificar").value(25000))
                .andExpect(jsonPath("$.ventasPorConfirmar").value(3))
                .andExpect(jsonPath("$.ventas", hasSize(3)));

        confirmarVentas(efectivo).andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/ventas/mis-pedidos")
                        .with(user(usernameJuan).roles("MESERO")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.efectivoPorEntregar").value(5000))
                .andExpect(jsonPath("$.transferenciaPorVerificar").value(25000))
                .andExpect(jsonPath("$.ventasPorConfirmar").value(2))
                .andExpect(jsonPath("$.ventas", hasSize(3)))
                .andExpect(jsonPath("$.ventas[?(@.id == %d)].estadoEntregaCaja".formatted(efectivo))
                        .value("ENTREGADO"));
    }

    // ─── Confirmación de la caja ────────────────────────────────────

    @Test
    void resumenAgrupaPorMeseroConTotalesCorrectos() throws Exception {
        ventaMesero(usernameJuan, 15000, 0);
        ventaMesero(usernameJuan, 0, 15000);
        ventaMesero(usernameJuan, 5000, 10000);
        ventaMesero(usernamePedro, 15000, 0);

        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes")
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].usuario").value(usernameJuan))
                .andExpect(jsonPath("$[0].cantidadVentas").value(3))
                .andExpect(jsonPath("$[0].totalEfectivo").value(20000))
                .andExpect(jsonPath("$[0].totalTransferencia").value(25000))
                .andExpect(jsonPath("$[0].ventas", hasSize(3)))
                .andExpect(jsonPath("$[0].ventas[2].pagoEfectivo").value(5000))
                .andExpect(jsonPath("$[0].ventas[2].pagoTransferencia").value(10000))
                .andExpect(jsonPath("$[1].usuario").value(usernamePedro))
                .andExpect(jsonPath("$[1].cantidadVentas").value(1))
                .andExpect(jsonPath("$[1].totalEfectivo").value(15000))
                .andExpect(jsonPath("$[1].totalTransferencia").value(0));
    }

    @Test
    void cajaConfirmaPorVentasYConfirmarDosVecesNoFalla() throws Exception {
        Long primera = ventaMesero(usernameJuan, 15000, 0);
        Long segunda = ventaMesero(usernameJuan, 5000, 10000);

        confirmarVentas(primera)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.confirmadas").value(1))
                .andExpect(jsonPath("$.totalEfectivo").value(15000))
                .andExpect(jsonPath("$.totalTransferencia").value(0));

        assertThat(ventaRepository.findById(primera).orElseThrow().getEstadoEntregaCaja())
                .isEqualTo(EstadoEntregaCaja.ENTREGADO);
        assertThat(ventaRepository.findById(segunda).orElseThrow().getEstadoEntregaCaja())
                .isEqualTo(EstadoEntregaCaja.PENDIENTE);

        confirmarVentas(primera)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.confirmadas").value(0));

        confirmarVentas(primera, segunda)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.confirmadas").value(1))
                .andExpect(jsonPath("$.totalEfectivo").value(5000))
                .andExpect(jsonPath("$.totalTransferencia").value(10000));

        List<AuditEvent> auditorias = auditEventRepository.findAll().stream()
                .filter(e -> "ENTREGA_CAJA_CONFIRMADA".equals(e.getEventType()))
                .toList();
        assertThat(auditorias).hasSize(2);
        assertThat(auditorias).allMatch(e -> usernameCaja.equals(e.getActorUsername()));
        AuditEvent mixta = auditorias.stream()
                .filter(e -> Objects.equals(e.getEntityId(), String.valueOf(segunda)))
                .findFirst()
                .orElseThrow();
        assertThat(mixta.getChanges())
                .extracting(c -> c.getFieldName() + "=" + normalizar(c.getNewValue()))
                .contains("estadoEntregaCaja=ENTREGADO", "mesero=" + usernameJuan,
                        "efectivo=5000", "transferencia=10000");
    }

    @Test
    void cajaConfirmaTodoDeUnMesero() throws Exception {
        ventaMesero(usernameJuan, 15000, 0);
        ventaMesero(usernameJuan, 0, 15000);
        Long ventaPedro = ventaMesero(usernamePedro, 15000, 0);

        confirmarMesero(usernameJuan)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.confirmadas").value(2))
                .andExpect(jsonPath("$.totalEfectivo").value(15000))
                .andExpect(jsonPath("$.totalTransferencia").value(15000));

        confirmarMesero(usernameJuan)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.confirmadas").value(0));

        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes")
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].usuario").value(usernamePedro))
                .andExpect(jsonPath("$[0].ventas[0].id").value(ventaPedro));
    }

    @Test
    void confirmarSinVentasNiMeseroEsError() throws Exception {
        mockMvc.perform(post("/api/v1/ventas/meseros/confirmar")
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Indica las ventas a confirmar o el mesero, no ambos"));
    }

    @Test
    void confirmarUnaVentaDeCajaEsError() throws Exception {
        Long ventaCaja = idDe(registrar(usernameCaja, "CAJA", cuerpoVenta(15000, 0, ""))
                .andExpect(status().isOk())
                .andReturn());

        confirmarVentas(ventaCaja)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("La venta #" + ventaCaja + " no es de un mesero"));
    }

    // ─── Cierre de turno ────────────────────────────────────────────

    @Test
    void cierreSeBloqueaConEfectivoPendienteYSePermiteAlConfirmar() throws Exception {
        Long venta = ventaMesero(usernameJuan, 15000, 0);

        cerrarTurno(115000, 0)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(
                        "No puedes cerrar turno. Pendientes por confirmar: "
                                + usernameJuan + " (1 venta: $15.000 efectivo, $0 transferencia)"));

        confirmarVentas(venta).andExpect(status().isOk());

        cerrarTurno(115000, 0).andExpect(status().isOk());
        assertThat(turnoCajaRepository.findById(turno.getId()).orElseThrow().getEstado())
                .isEqualTo(EstadoTurno.CERRADO);
    }

    @Test
    void cierreSeBloqueaConTransferenciaPendienteYSePermiteAlConfirmarElMesero() throws Exception {
        ventaMesero(usernameJuan, 0, 15000);
        ventaMesero(usernameJuan, 0, 15000);
        ventaMesero(usernamePedro, 5000, 10000);

        cerrarTurno(105000, 40000)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString(
                        usernameJuan + " (2 ventas: $0 efectivo, $30.000 transferencia)")))
                .andExpect(jsonPath("$.message").value(containsString(
                        usernamePedro + " (1 venta: $5.000 efectivo, $10.000 transferencia)")));

        confirmarMesero(usernameJuan).andExpect(status().isOk());

        cerrarTurno(105000, 40000)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString(usernamePedro)));

        confirmarMesero(usernamePedro).andExpect(status().isOk());

        cerrarTurno(105000, 40000).andExpect(status().isOk());
    }

    @Test
    void anularVentaPendienteLaSacaDePendientesYPermiteCerrar() throws Exception {
        Long venta = ventaMesero(usernameJuan, 0, 15000);
        assertThat(stockActual()).isEqualTo(STOCK_INICIAL - 1);

        mockMvc.perform(post("/api/v1/ventas/{id}/anular", venta)
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{ \"motivo\": \"La transferencia no llegó\" }"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("ANULADA"));

        assertThat(stockActual()).isEqualTo(STOCK_INICIAL);

        mockMvc.perform(get("/api/v1/ventas/meseros/pendientes")
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(get("/api/v1/ventas/mis-pedidos")
                        .with(user(usernameJuan).roles("MESERO")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ventasPorConfirmar").value(0))
                .andExpect(jsonPath("$.transferenciaPorVerificar").value(0))
                .andExpect(jsonPath("$.ventas[0].estado").value("ANULADA"));

        confirmarVentas(venta).andExpect(status().isBadRequest());

        cerrarTurno(100000, 0).andExpect(status().isOk());
    }

    @Test
    void meseroNoPuedeAnular() throws Exception {
        Long venta = ventaMesero(usernameJuan, 15000, 0);

        mockMvc.perform(post("/api/v1/ventas/{id}/anular", venta)
                        .with(user(usernameJuan).roles("MESERO")))
                .andExpect(status().isForbidden());
    }

    // ─── Helpers ────────────────────────────────────────────────────

    private Long ventaMesero(String username, int efectivo, int transferencia) throws Exception {
        MvcResult result = registrar(username, "MESERO", cuerpoVenta(efectivo, transferencia, ""))
                .andExpect(status().isOk())
                .andReturn();
        return idDe(result);
    }

    private String cuerpoVenta(int efectivo, int transferencia, String extra) {
        String formaPago = efectivo > 0 ? "EFECTIVO" : "TRANSFERENCIA";
        return """
                {
                  "tipoVenta": "LOCAL",
                  "formaPago": "%s",
                  %s
                  "pagoEfectivo": %d,
                  "pagoTransferencia": %d,
                  "detalles": [ { "productoId": %d, "cantidad": 1 } ]
                }
                """.formatted(formaPago, extra, efectivo, transferencia, productoMenuId);
    }

    private ResultActions registrar(String username, String rol, String cuerpo) throws Exception {
        return mockMvc.perform(post("/api/v1/ventas")
                .with(user(username).roles(rol))
                .contentType(MediaType.APPLICATION_JSON)
                .content(cuerpo));
    }

    private ResultActions confirmarVentas(Long... ids) throws Exception {
        String lista = String.join(",", java.util.Arrays.stream(ids).map(String::valueOf).toList());
        return mockMvc.perform(post("/api/v1/ventas/meseros/confirmar")
                .with(user(usernameCaja).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{ \"ventaIds\": [" + lista + "] }"));
    }

    private ResultActions confirmarMesero(String username) throws Exception {
        return mockMvc.perform(post("/api/v1/ventas/meseros/confirmar")
                .with(user(usernameCaja).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{ \"usuario\": \"" + username + "\" }"));
    }

    private ResultActions cerrarTurno(int efectivoContado, int transferencias) throws Exception {
        return mockMvc.perform(post("/api/v1/turnos/cerrar")
                .with(user(usernameCaja).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{ \"efectivoContado\": %d, \"transferenciasVerificadas\": %d }"
                        .formatted(efectivoContado, transferencias)));
    }

    private List<String> movimientosDeVenta(Long ventaId) {
        List<MovimientoFinanciero> movimientos = movimientoFinancieroRepository.findByTurnoOrderByFechaAsc(turno);
        return movimientos.stream()
                .filter(m -> m.getVenta() != null && Objects.equals(m.getVenta().getId(), ventaId))
                .map(m -> m.getMedio() + "/" + m.getMonto().stripTrailingZeros().toPlainString())
                .toList();
    }

    private static String normalizar(String valor) {
        if (valor == null || !valor.matches("-?\\d+(\\.\\d+)?")) {
            return valor;
        }
        return new BigDecimal(valor).stripTrailingZeros().toPlainString();
    }

    private int stockActual() {
        return inventarioDiarioRepository.findById(inventarioId).orElseThrow().getStockActual();
    }

    private static Long idDe(MvcResult result) throws Exception {
        Number id = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private Rol rol(String nombre) {
        return rolRepository.findByNombre(nombre)
                .orElseGet(() -> rolRepository.save(Rol.builder().nombre(nombre).build()));
    }

    private Usuario usuario(String username, Rol rol) {
        return usuarioRepository.save(Usuario.builder()
                .username(username)
                .password("123")
                .rol(rol)
                .activo(true)
                .build());
    }

    private static String sufijo() {
        return UUID.randomUUID().toString().substring(0, 8);
    }
}
