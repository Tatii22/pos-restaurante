package com.pos.integration;

import com.pos.entity.Categoria;
import com.pos.entity.EstadoTurno;
import com.pos.entity.EstadoVenta;
import com.pos.entity.InventarioDiario;
import com.pos.entity.MenuDiario;
import com.pos.entity.MovimientoFinanciero;
import com.pos.entity.MovimientoFinancieroTipo;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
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

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Documenta el comportamiento actual de anular (venta despachada) y cancelar
 * (venta en proceso): dinero del turno, inventario del menú del día y movimientos.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class VentaAnulacionIntegrationTest {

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

    private String usernameCaja;
    private String usernameDomi;
    private Long productoMenuId;
    private Long inventarioId;
    private TurnoCaja turno;

    @BeforeEach
    void setUp() {
        Rol rolCaja = rolRepository.findByNombre("CAJA")
                .orElseGet(() -> rolRepository.save(Rol.builder().nombre("CAJA").build()));
        Rol rolDomi = rolRepository.findByNombre("DOMI")
                .orElseGet(() -> rolRepository.save(Rol.builder().nombre("DOMI").build()));

        usernameCaja = "caja_" + UUID.randomUUID().toString().substring(0, 8);
        usernameDomi = "domi_" + UUID.randomUUID().toString().substring(0, 8);

        Usuario caja = usuarioRepository.save(Usuario.builder()
                .username(usernameCaja)
                .password("123")
                .rol(rolCaja)
                .activo(true)
                .build());

        usuarioRepository.save(Usuario.builder()
                .username(usernameDomi)
                .password("123")
                .rol(rolDomi)
                .activo(true)
                .build());

        Categoria categoria = categoriaRepository.save(Categoria.builder()
                .nombre("Menu " + UUID.randomUUID().toString().substring(0, 5))
                .activa(true)
                .build());

        Producto productoMenu = productoRepository.save(Producto.builder()
                .nombre("Sopa del dia")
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
                .stockInicial(10)
                .stockActual(10)
                .build()).getId();
    }

    @Test
    void anularVentaContadoDevuelveDineroEInventario() throws Exception {
        Long ventaId = crearVentaLocal(2, false, 30000);

        assertThat(stockActual()).isEqualTo(8);
        assertThat(totalVentasTurno()).isEqualByComparingTo("30000");

        mockMvc.perform(post("/api/v1/ventas/{id}/anular", ventaId)
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "motivo": "  Cliente\\ndevolvio el pedido  " }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.ANULADA.name()))
                .andExpect(jsonPath("$.saldoPendiente").value(0));

        Venta venta = ventaRepository.findById(ventaId).orElseThrow();
        assertThat(venta.getEstado()).isEqualTo(EstadoVenta.ANULADA);
        assertThat(venta.getMotivoAnulacion()).isEqualTo("Cliente devolvio el pedido");
        assertThat(venta.getFechaAnulacion()).isNotNull();

        assertThat(totalVentasTurno()).isEqualByComparingTo("0");
        assertThat(stockActual()).isEqualTo(10);

        List<MovimientoFinanciero> anulaciones = movimientosDeTipo(MovimientoFinancieroTipo.ANULACION_VENTA);
        assertThat(anulaciones)
                .extracting(m -> m.getMedio() + "/" + m.getDireccion() + "/"
                        + m.getMonto().stripTrailingZeros().toPlainString())
                .containsExactly("EFECTIVO/-1/30000");
    }

    @Test
    void anularSinMotivoRegistraMotivoPorDefecto() throws Exception {
        Long ventaId = crearVentaLocal(1, false, 15000);

        mockMvc.perform(post("/api/v1/ventas/{id}/anular", ventaId)
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.ANULADA.name()));

        assertThat(ventaRepository.findById(ventaId).orElseThrow().getMotivoAnulacion())
                .isEqualTo("Sin motivo registrado");
    }

    @Test
    void anularVentaFiadaConAbonoSoloRevierteLoAbonado() throws Exception {
        Long ventaId = crearVentaLocal(1, true, 4000);

        assertThat(totalVentasTurno()).isEqualByComparingTo("4000");

        mockMvc.perform(post("/api/v1/ventas/{id}/anular", ventaId)
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "motivo": "Error de digitacion" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.ANULADA.name()))
                .andExpect(jsonPath("$.saldoPendiente").value(0));

        assertThat(totalVentasTurno()).isEqualByComparingTo("0");
        assertThat(stockActual()).isEqualTo(10);

        List<MovimientoFinanciero> anulaciones = movimientosDeTipo(MovimientoFinancieroTipo.ANULACION_VENTA);
        assertThat(anulaciones)
                .extracting(m -> m.getMedio() + "/" + m.getDireccion() + "/"
                        + m.getMonto().stripTrailingZeros().toPlainString())
                .containsExactly("EFECTIVO/-1/4000");
    }

    @Test
    void noSePuedeAnularUnaVentaEnProceso() throws Exception {
        Long ventaId = crearDomicilioEnProceso();

        mockMvc.perform(post("/api/v1/ventas/{id}/anular", ventaId)
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"))
                .andExpect(jsonPath("$.message").value("Solo se pueden anular ventas despachadas"));
    }

    @Test
    void soloCajaPuedeAnular() throws Exception {
        Long ventaId = crearVentaLocal(1, false, 15000);

        mockMvc.perform(post("/api/v1/ventas/{id}/anular", ventaId)
                        .with(user(usernameDomi).roles("DOMI")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCESS_DENIED"));

        assertThat(ventaRepository.findById(ventaId).orElseThrow().getEstado())
                .isEqualTo(EstadoVenta.DESPACHADA);
    }

    @Test
    void cancelarDomicilioEnProcesoDevuelveInventarioSinMoverDinero() throws Exception {
        Long ventaId = crearDomicilioEnProceso();

        assertThat(stockActual()).isEqualTo(9);

        mockMvc.perform(post("/api/v1/ventas/{id}/cancelar", ventaId)
                        .with(user(usernameDomi).roles("DOMI")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.CANCELADA.name()));

        assertThat(stockActual()).isEqualTo(10);
        assertThat(totalVentasTurno()).isEqualByComparingTo("0");
        assertThat(movimientoFinancieroRepository.findByTurnoOrderByFechaAsc(turno)).isEmpty();
    }

    @Test
    void noSePuedeCancelarUnaVentaDespachada() throws Exception {
        Long ventaId = crearVentaLocal(1, false, 15000);

        mockMvc.perform(post("/api/v1/ventas/{id}/cancelar", ventaId)
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Solo se pueden cancelar ventas en proceso"));

        assertThat(stockActual()).isEqualTo(9);
    }

    private Long crearVentaLocal(int cantidad, boolean fiado, int pagoEfectivo) throws Exception {
        String datosFiado = fiado
                ? "\"fiado\": true, \"clienteNombre\": \"Ana Gomez\", \"telefono\": \"3001112233\","
                : "";
        MvcResult result = mockMvc.perform(post("/api/v1/ventas")
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tipoVenta": "LOCAL",
                                  "formaPago": "EFECTIVO",
                                  %s
                                  "pagoEfectivo": %d,
                                  "pagoTransferencia": 0,
                                  "detalles": [ { "productoId": %d, "cantidad": %d } ]
                                }
                                """.formatted(datosFiado, pagoEfectivo, productoMenuId, cantidad)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.DESPACHADA.name()))
                .andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private Long crearDomicilioEnProceso() throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/ventas")
                        .with(user(usernameDomi).roles("DOMI"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tipoVenta": "DOMICILIO",
                                  "formaPago": "EFECTIVO",
                                  "clienteNombre": "Juan Perez",
                                  "telefono": "3001234567",
                                  "direccion": "Calle 123 # 45-67",
                                  "detalles": [ { "productoId": %d, "cantidad": 1 } ]
                                }
                                """.formatted(productoMenuId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.EN_PROCESO.name()))
                .andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private int stockActual() {
        return inventarioDiarioRepository.findById(inventarioId).orElseThrow().getStockActual();
    }

    private BigDecimal totalVentasTurno() {
        return turnoCajaRepository.findById(turno.getId()).orElseThrow().getTotalVentas();
    }

    private List<MovimientoFinanciero> movimientosDeTipo(MovimientoFinancieroTipo tipo) {
        return movimientoFinancieroRepository.findByTurnoOrderByFechaAsc(turno).stream()
                .filter(m -> m.getTipo() == tipo)
                .toList();
    }
}
