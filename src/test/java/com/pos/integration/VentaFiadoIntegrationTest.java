package com.pos.integration;

import com.pos.entity.AbonoFiado;
import com.pos.entity.Categoria;
import com.pos.entity.EstadoTurno;
import com.pos.entity.EstadoVenta;
import com.pos.entity.FormaPago;
import com.pos.entity.MedioFinanciero;
import com.pos.entity.MovimientoFinanciero;
import com.pos.entity.MovimientoFinancieroTipo;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.repository.AbonoFiadoRepository;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.MovimientoFinancieroRepository;
import com.pos.repository.ProductoRepository;
import com.pos.repository.RolRepository;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.UsuarioRepository;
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
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Documenta el comportamiento actual de las ventas fiadas: venta local fiada
 * (con y sin abono inicial) y paso de un domicilio en proceso a fiado.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class VentaFiadoIntegrationTest {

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
    private AbonoFiadoRepository abonoFiadoRepository;

    @Autowired
    private MovimientoFinancieroRepository movimientoFinancieroRepository;

    private String usernameCaja;
    private String usernameDomi;
    private Long productoId;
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
                .nombre("Platos " + UUID.randomUUID().toString().substring(0, 5))
                .activa(true)
                .build());

        productoId = productoRepository.save(Producto.builder()
                .nombre("Almuerzo ejecutivo")
                .precio(new BigDecimal("12000.00"))
                .activo(true)
                .categoria(categoria)
                .tipoVenta(TipoVentaProducto.SIEMPRE_DISPONIBLE)
                .build()).getId();

        turno = turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(LocalDateTime.now())
                .montoInicial(new BigDecimal("100000.00"))
                .totalVentas(BigDecimal.ZERO)
                .totalGastos(BigDecimal.ZERO)
                .numeroTurno(1)
                .estado(EstadoTurno.ABIERTO)
                .usuario(caja)
                .build());
    }

    @Test
    void ventaLocalFiadaSinPagoDejaTodoComoSaldoPendiente() throws Exception {
        mockMvc.perform(post("/api/v1/ventas")
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(ventaLocalFiada("\"clienteNombre\": \"Ana Gomez\", \"telefono\": \"3001112233\"", 0, 0)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.DESPACHADA.name()))
                .andExpect(jsonPath("$.condicionPago").value("FIADO"))
                .andExpect(jsonPath("$.formaPago").value("FIADO"))
                .andExpect(jsonPath("$.total").value(12000))
                .andExpect(jsonPath("$.saldoPendiente").value(12000))
                .andExpect(jsonPath("$.pagoEfectivo").value(0))
                .andExpect(jsonPath("$.clienteNombre").value("Ana Gomez"))
                .andExpect(jsonPath("$.clienteId").isNumber());

        assertThat(turnoCajaRepository.findById(turno.getId()).orElseThrow().getTotalVentas())
                .isEqualByComparingTo("0");
        assertThat(abonoFiadoRepository.findByTurnoAndFechaAnulacionIsNullOrderByFechaAsc(turno)).isEmpty();

        List<MovimientoFinanciero> movimientos = movimientoFinancieroRepository.findByTurnoOrderByFechaAsc(turno);
        assertThat(movimientos).hasSize(1);
        assertThat(movimientos.get(0).getTipo()).isEqualTo(MovimientoFinancieroTipo.VENTA_FIADA);
        assertThat(movimientos.get(0).getMedio()).isEqualTo(MedioFinanciero.CARTERA);
        assertThat(movimientos.get(0).getMonto()).isEqualByComparingTo("12000");
        assertThat(movimientos.get(0).getDireccion()).isEqualTo(1);
    }

    @Test
    void ventaLocalFiadaConAbonoParcialSoloSumaElAbonoAlTurno() throws Exception {
        mockMvc.perform(post("/api/v1/ventas")
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(ventaLocalFiada("\"clienteNombre\": \"Ana Gomez\", \"telefono\": \"3001112233\"", 5000, 0)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.condicionPago").value("FIADO"))
                .andExpect(jsonPath("$.formaPago").value("FIADO"))
                .andExpect(jsonPath("$.total").value(12000))
                .andExpect(jsonPath("$.saldoPendiente").value(7000))
                .andExpect(jsonPath("$.pagoEfectivo").value(5000));

        assertThat(turnoCajaRepository.findById(turno.getId()).orElseThrow().getTotalVentas())
                .isEqualByComparingTo("5000");

        List<AbonoFiado> abonos = abonoFiadoRepository.findByTurnoAndFechaAnulacionIsNullOrderByFechaAsc(turno);
        assertThat(abonos).hasSize(1);
        assertThat(abonos.get(0).getMonto()).isEqualByComparingTo("5000");
        assertThat(abonos.get(0).getMontoEfectivo()).isEqualByComparingTo("5000");
        assertThat(abonos.get(0).getMontoTransferencia()).isEqualByComparingTo("0");
        assertThat(abonos.get(0).getFormaPago()).isEqualTo(FormaPago.EFECTIVO);
        assertThat(abonos.get(0).getCliente().getTelefono()).isEqualTo("3001112233");

        List<MovimientoFinanciero> movimientos = movimientoFinancieroRepository.findByTurnoOrderByFechaAsc(turno);
        assertThat(movimientos)
                .extracting(m -> m.getTipo() + "/" + m.getMedio() + "/" + m.getDireccion() + "/"
                        + m.getMonto().stripTrailingZeros().toPlainString())
                .containsExactlyInAnyOrder(
                        "VENTA_FIADA/CARTERA/1/12000",
                        "ABONO_CON_VENTA_FIADA/EFECTIVO/1/5000",
                        "ABONO_CON_VENTA_FIADA/CARTERA/-1/5000");
    }

    @Test
    void ventaLocalFiadaSinDatosDeClienteEsRechazada() throws Exception {
        // Con fiado=true y sin clienteId, FiadoService valida primero el teléfono.
        mockMvc.perform(post("/api/v1/ventas")
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(ventaLocalFiada("\"clienteNombre\": null", 0, 0)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("BAD_REQUEST"))
                .andExpect(jsonPath("$.message").value("El telefono debe tener entre 7 y 15 digitos"));

        assertThat(movimientoFinancieroRepository.findByTurnoOrderByFechaAsc(turno)).isEmpty();
    }

    @Test
    void marcarDomicilioEnProcesoComoFiadoSinAbono() throws Exception {
        Long ventaId = crearDomicilioEnProceso();

        mockMvc.perform(put("/api/v1/ventas/{id}/fiado", ventaId)
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "clienteNombre": "Juan Perez", "clienteTelefono": "3001234567" }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.DESPACHADA.name()))
                .andExpect(jsonPath("$.condicionPago").value("FIADO"))
                .andExpect(jsonPath("$.formaPago").value("FIADO"))
                .andExpect(jsonPath("$.total").value(12000))
                .andExpect(jsonPath("$.saldoPendiente").value(12000))
                .andExpect(jsonPath("$.clienteId").isNumber());

        assertThat(turnoCajaRepository.findById(turno.getId()).orElseThrow().getTotalVentas())
                .isEqualByComparingTo("0");
        assertThat(abonoFiadoRepository.findByTurnoAndFechaAnulacionIsNullOrderByFechaAsc(turno)).isEmpty();

        List<MovimientoFinanciero> movimientos = movimientoFinancieroRepository.findByTurnoOrderByFechaAsc(turno);
        assertThat(movimientos).hasSize(1);
        assertThat(movimientos.get(0).getTipo()).isEqualTo(MovimientoFinancieroTipo.VENTA_FIADA);
        assertThat(movimientos.get(0).getMonto()).isEqualByComparingTo("12000");
    }

    @Test
    void marcarDomicilioEnProcesoComoFiadoConAbonoPorTransferencia() throws Exception {
        Long ventaId = crearDomicilioEnProceso();

        mockMvc.perform(put("/api/v1/ventas/{id}/fiado", ventaId)
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "clienteNombre": "Juan Perez",
                                  "clienteTelefono": "3001234567",
                                  "pagoEfectivo": 0,
                                  "pagoTransferencia": 8000
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.DESPACHADA.name()))
                .andExpect(jsonPath("$.condicionPago").value("FIADO"))
                .andExpect(jsonPath("$.saldoPendiente").value(4000))
                .andExpect(jsonPath("$.pagoTransferencia").value(8000));

        assertThat(turnoCajaRepository.findById(turno.getId()).orElseThrow().getTotalVentas())
                .isEqualByComparingTo("8000");

        List<AbonoFiado> abonos = abonoFiadoRepository.findByTurnoAndFechaAnulacionIsNullOrderByFechaAsc(turno);
        assertThat(abonos).hasSize(1);
        assertThat(abonos.get(0).getMonto()).isEqualByComparingTo("8000");
        assertThat(abonos.get(0).getFormaPago()).isEqualTo(FormaPago.TRANSFERENCIA);

        List<MovimientoFinanciero> movimientos = movimientoFinancieroRepository.findByTurnoOrderByFechaAsc(turno);
        assertThat(movimientos)
                .extracting(m -> m.getTipo() + "/" + m.getMedio() + "/" + m.getDireccion() + "/"
                        + m.getMonto().stripTrailingZeros().toPlainString())
                .containsExactlyInAnyOrder(
                        "VENTA_FIADA/CARTERA/1/12000",
                        "ABONO_CON_VENTA_FIADA/TRANSFERENCIA/1/8000",
                        "ABONO_CON_VENTA_FIADA/CARTERA/-1/8000");
    }

    @Test
    void noSePuedeMarcarComoFiadoUnDomicilioYaDespachado() throws Exception {
        Long ventaId = crearDomicilioEnProceso();

        mockMvc.perform(put("/api/v1/ventas/{id}/fiado", ventaId)
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "clienteNombre": "Juan Perez", "clienteTelefono": "3001234567" }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/v1/ventas/{id}/fiado", ventaId)
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "clienteNombre": "Juan Perez", "clienteTelefono": "3001234567" }
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Solo se pueden marcar como fiado los pedidos en proceso"));
    }

    private String ventaLocalFiada(String datosCliente, int pagoEfectivo, int pagoTransferencia) {
        return """
                {
                  "tipoVenta": "LOCAL",
                  "formaPago": "EFECTIVO",
                  "fiado": true,
                  %s,
                  "pagoEfectivo": %d,
                  "pagoTransferencia": %d,
                  "detalles": [ { "productoId": %d, "cantidad": 1 } ]
                }
                """.formatted(datosCliente, pagoEfectivo, pagoTransferencia, productoId);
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
                                """.formatted(productoId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value(EstadoVenta.EN_PROCESO.name()))
                .andReturn();

        Number id = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }
}
