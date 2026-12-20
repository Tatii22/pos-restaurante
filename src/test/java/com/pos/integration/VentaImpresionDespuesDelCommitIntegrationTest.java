package com.pos.integration;

import com.pos.dto.venta.VentaCreateDTO;
import com.pos.dto.venta.VentaDetalleCreateDTO;
import com.pos.entity.Categoria;
import com.pos.entity.EstadoTurno;
import com.pos.entity.FormaPago;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVenta;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.entity.Venta;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.ProductoRepository;
import com.pos.repository.RolRepository;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.UsuarioRepository;
import com.pos.repository.VentaRepository;
import com.pos.service.ImpresoraTtermicaService;
import com.pos.service.VentaService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * La factura automática se imprime después del commit de la venta. Este test no
 * es @Transactional: necesita que las transacciones confirmen de verdad para que
 * se dispare el listener AFTER_COMMIT. Por eso usa su propia base H2 y cierra el
 * turno al terminar cada test.
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties =
        "spring.datasource.url=jdbc:h2:mem:impresion_commit;MODE=MySQL;DB_CLOSE_DELAY=-1;DB_CLOSE_ON_EXIT=FALSE")
class VentaImpresionDespuesDelCommitIntegrationTest {

    @MockitoBean
    private ImpresoraTtermicaService impresora;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private VentaService ventaService;

    @Autowired
    private PlatformTransactionManager transactionManager;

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

    private String usernameCaja;
    private String usernameDomi;
    private Long productoId;
    private Long turnoId;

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
                .nombre("Bebidas " + UUID.randomUUID().toString().substring(0, 5))
                .activa(true)
                .build());

        productoId = productoRepository.save(Producto.builder()
                .nombre("Jugo natural")
                .precio(new BigDecimal("12000.00"))
                .activo(true)
                .categoria(categoria)
                .tipoVenta(TipoVentaProducto.SIEMPRE_DISPONIBLE)
                .build()).getId();

        turnoId = turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(LocalDateTime.now())
                .montoInicial(new BigDecimal("100000.00"))
                .totalVentas(BigDecimal.ZERO)
                .totalGastos(BigDecimal.ZERO)
                .numeroTurno(1)
                .estado(EstadoTurno.ABIERTO)
                .usuario(caja)
                .build()).getId();
    }

    @AfterEach
    void cerrarTurno() {
        // Los datos de este test sí se confirman: se cierra el turno para que el
        // siguiente test encuentre un único turno abierto.
        turnoCajaRepository.findById(turnoId).ifPresent(turno -> {
            turno.setEstado(EstadoTurno.CERRADO);
            turno.setFechaCierre(LocalDateTime.now());
            turnoCajaRepository.save(turno);
        });
    }

    @Test
    void siLaImpresoraFallaLaVentaIgualQuedaGuardada() throws Exception {
        AtomicBoolean ventaConfirmadaAlImprimir = new AtomicBoolean(false);
        doAnswer(invocation -> {
            Venta venta = invocation.getArgument(0);
            ventaConfirmadaAlImprimir.set(ventaRepository.existsById(venta.getId()));
            throw new IllegalStateException("Impresora apagada");
        }).when(impresora).imprimirFactura(any(Venta.class), any(), any());

        MvcResult result = mockMvc.perform(post("/api/v1/ventas")
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tipoVenta": "LOCAL",
                                  "formaPago": "EFECTIVO",
                                  "pagoEfectivo": 20000,
                                  "pagoTransferencia": 0,
                                  "detalles": [ { "productoId": %d, "cantidad": 1 } ]
                                }
                                """.formatted(productoId)))
                .andExpect(status().isOk())
                .andReturn();

        Number ventaIdRaw = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        Long ventaId = ventaIdRaw.longValue();

        assertThat(ventaRepository.existsById(ventaId)).isTrue();
        assertThat(turnoCajaRepository.findById(turnoId).orElseThrow().getTotalVentas())
                .isEqualByComparingTo("12000");

        // Se intentó imprimir una vez, con los montos aplicados (no lo recibido), y la venta ya estaba confirmada.
        verify(impresora, times(1)).imprimirFactura(
                argThat(v -> v.getId().equals(ventaId)),
                argThat(efectivo -> efectivo.compareTo(new BigDecimal("12000")) == 0),
                argThat(transferencia -> transferencia.compareTo(BigDecimal.ZERO) == 0));
        assertThat(ventaConfirmadaAlImprimir).isTrue();
    }

    @Test
    void siLaTransaccionHaceRollbackNoSeImprimeNada() {
        long ventasAntes = ventaRepository.count();
        TransactionTemplate tx = new TransactionTemplate(transactionManager);

        tx.executeWithoutResult(status -> {
            Usuario caja = usuarioRepository.findByUsername(usernameCaja).orElseThrow();
            ventaService.registrarVenta(new VentaCreateDTO(
                    TipoVenta.LOCAL, FormaPago.EFECTIVO, null, null, null, null, null,
                    null, null, false, new BigDecimal("12000"), BigDecimal.ZERO,
                    List.of(new VentaDetalleCreateDTO(productoId, 1, null))), caja);
            // Simula que la venta falla al confirmar después de haberse registrado
            status.setRollbackOnly();
        });

        verify(impresora, never()).imprimirFactura(any(Venta.class), any(), any());
        verify(impresora, never()).imprimirFactura(any(Venta.class));
        assertThat(ventaRepository.count()).isEqualTo(ventasAntes);
        assertThat(turnoCajaRepository.findById(turnoId).orElseThrow().getTotalVentas())
                .isEqualByComparingTo("0");
    }

    @Test
    void despacharDomicilioImprimeLaFacturaDespuesDelCommit() throws Exception {
        MvcResult creada = mockMvc.perform(post("/api/v1/ventas")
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
                                """.formatted(productoId)))
                .andExpect(status().isOk())
                .andReturn();
        Number ventaIdRaw = com.jayway.jsonpath.JsonPath.read(creada.getResponse().getContentAsString(), "$.id");
        Long ventaId = ventaIdRaw.longValue();

        // Un domicilio en proceso todavía no imprime factura.
        verify(impresora, never()).imprimirFactura(any(Venta.class), any(), any());

        mockMvc.perform(post("/api/v1/ventas/{id}/despachar", ventaId)
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "formaPago": "TRANSFERENCIA", "pagoEfectivo": 0, "pagoTransferencia": 12000 }
                                """))
                .andExpect(status().isOk());

        verify(impresora, times(1)).imprimirFactura(
                argThat(v -> v.getId().equals(ventaId)),
                argThat(efectivo -> efectivo.compareTo(BigDecimal.ZERO) == 0),
                argThat(transferencia -> transferencia.compareTo(new BigDecimal("12000")) == 0));
    }
}
