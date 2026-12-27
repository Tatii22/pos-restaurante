package com.pos.integration;

import com.pos.entity.Categoria;
import com.pos.entity.EstadoTurno;
import com.pos.entity.FormaPago;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoGasto;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.ProductoRepository;
import com.pos.repository.RolRepository;
import com.pos.repository.TipoGastoRepository;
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
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Los reportes cuentan las ventas despachadas del rango con el mismo criterio en
 * todas sus métricas, aunque el turno siga abierto; las mixtas quedan como MIXTO.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ReporteTurnoAbiertoIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private RolRepository rolRepository;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private CategoriaRepository categoriaRepository;
    @Autowired private ProductoRepository productoRepository;
    @Autowired private TurnoCajaRepository turnoCajaRepository;
    @Autowired private VentaRepository ventaRepository;
    @Autowired private TipoGastoRepository tipoGastoRepository;

    private String usernameCaja;
    private Long productoId;
    private String hoy;

    @BeforeEach
    void setUp() {
        usernameCaja = "caja_" + sufijo();
        Usuario caja = usuarioRepository.save(Usuario.builder()
                .username(usernameCaja).password("123").rol(rol("CAJA")).activo(true).build());

        Categoria categoria = categoriaRepository.save(Categoria.builder()
                .nombre("Bebidas " + sufijo()).activa(true).build());
        productoId = productoRepository.save(Producto.builder()
                .nombre("Limonada").precio(new BigDecimal("15000.00")).activo(true)
                .categoria(categoria).tipoVenta(TipoVentaProducto.SIEMPRE_DISPONIBLE).build()).getId();

        turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(LocalDateTime.now())
                .montoInicial(new BigDecimal("100000.00"))
                .totalVentas(BigDecimal.ZERO)
                .totalGastos(BigDecimal.ZERO)
                .numeroTurno(1)
                .estado(EstadoTurno.ABIERTO)
                .usuario(caja)
                .build());
        hoy = LocalDate.now().toString();
    }

    @Test
    void conTurnoAbiertoYTresVentasElReporteLasCuentaIgualQueElRecaudo() throws Exception {
        venta(15000, 0);
        venta(0, 15000);
        venta(5000, 10000);

        mockMvc.perform(get("/api/v1/reportes/ventas")
                        .param("fechaInicio", hoy).param("fechaFin", hoy)
                        .with(user("admin_" + sufijo()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalVentas").value(3))
                .andExpect(jsonPath("$.totalNeto").value(45000))
                .andExpect(jsonPath("$.totalBruto").value(45000))
                .andExpect(jsonPath("$.totalVentasContado").value(3))
                .andExpect(jsonPath("$.totalVentasFiadas").value(0))
                .andExpect(jsonPath("$.recaudoReal").value(45000))
                .andExpect(jsonPath("$.ventas", hasSize(3)));

        mockMvc.perform(get("/api/v1/reportes/rentabilidad")
                        .param("fechaInicio", hoy).param("fechaFin", hoy)
                        .with(user("admin_" + sufijo()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalVentasComerciales").value(45000))
                .andExpect(jsonPath("$.ventasContado").value(45000))
                .andExpect(jsonPath("$.recaudoReal").value(45000))
                .andExpect(jsonPath("$.ventas", hasSize(3)));
    }

    @Test
    void ventaConEfectivoYTransferenciaQuedaMixto() throws Exception {
        Long efectivo = venta(15000, 0);
        Long transferencia = venta(0, 15000);
        Long mixta = venta(5000, 10000);

        assertThat(ventaRepository.findById(efectivo).orElseThrow().getFormaPago()).isEqualTo(FormaPago.EFECTIVO);
        assertThat(ventaRepository.findById(transferencia).orElseThrow().getFormaPago()).isEqualTo(FormaPago.TRANSFERENCIA);
        assertThat(ventaRepository.findById(mixta).orElseThrow().getFormaPago()).isEqualTo(FormaPago.MIXTO);
    }

    @Test
    void serieDiariaDevuelveUnPuntoPorDiaConLasVentasDeHoy() throws Exception {
        venta(15000, 0);
        venta(5000, 10000);
        String ayer = LocalDate.now().minusDays(1).toString();

        mockMvc.perform(get("/api/v1/reportes/serie-diaria")
                        .param("fechaInicio", ayer).param("fechaFin", hoy)
                        .with(user("admin_" + sufijo()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].fecha").value(ayer))
                .andExpect(jsonPath("$[0].ventasNetas").value(0))
                .andExpect(jsonPath("$[1].fecha").value(hoy))
                .andExpect(jsonPath("$[1].ventasNetas").value(30000))
                .andExpect(jsonPath("$[1].gastos").value(0));
    }

    @Test
    void serieDiariaEsSoloParaAdmin() throws Exception {
        mockMvc.perform(get("/api/v1/reportes/serie-diaria")
                        .param("fechaInicio", hoy).param("fechaFin", hoy)
                        .with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isForbidden());
    }

    @Test
    void rentabilidadDiceElTipoDeCadaGastoYElTurnoCuadraConSuDetalle() throws Exception {
        venta(15000, 0);
        TurnoCaja turno = turnoCajaRepository.findByEstado(EstadoTurno.ABIERTO).orElseThrow();
        TipoGasto tipo = tipoGastoRepository.save(TipoGasto.builder().nombre("Insumos " + sufijo()).build());
        mockMvc.perform(post("/api/v1/gastos-caja")
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "descripcion": "Hielo", "monto": 4000, "montoEfectivo": 4000, "montoTransferencia": 0, "tipoGastoId": %d }
                                """.formatted(tipo.getId())))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/reportes/rentabilidad")
                        .param("fechaInicio", hoy).param("fechaFin", hoy)
                        .with(user("admin_" + sufijo()).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gananciaNeta").value(11000))
                .andExpect(jsonPath("$.gastos[0].tipo").value(tipo.getNombre()));

        for (String rol : new String[]{"CAJA", "ADMIN"}) {
            mockMvc.perform(get("/api/v1/reportes/turnos/" + turno.getId()).with(user(usernameCaja).roles(rol)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.totalEfectivo").value(15000))
                    .andExpect(jsonPath("$.totalGastos").value(4000))
                    .andExpect(jsonPath("$.gastos[0].valor").value(4000));
        }
    }

    @Test
    void elReporteDelTurnoNoLoVenDomiNiMesero() throws Exception {
        Long turnoId = turnoCajaRepository.findByEstado(EstadoTurno.ABIERTO).orElseThrow().getId();
        for (String rol : new String[]{"DOMI", "MESERO"}) {
            mockMvc.perform(get("/api/v1/reportes/turnos/" + turnoId).with(user("otro_" + sufijo()).roles(rol)))
                    .andExpect(status().isForbidden());
        }
    }

    private Long venta(int efectivo, int transferencia) throws Exception {
        String formaPago = efectivo > 0 ? "EFECTIVO" : "TRANSFERENCIA";
        MvcResult result = mockMvc.perform(post("/api/v1/ventas")
                        .with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tipoVenta": "LOCAL",
                                  "formaPago": "%s",
                                  "pagoEfectivo": %d,
                                  "pagoTransferencia": %d,
                                  "detalles": [ { "productoId": %d, "cantidad": 1 } ]
                                }
                                """.formatted(formaPago, efectivo, transferencia, productoId)))
                .andExpect(status().isOk())
                .andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(result.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private Rol rol(String nombre) {
        return rolRepository.findByNombre(nombre)
                .orElseGet(() -> rolRepository.save(Rol.builder().nombre(nombre).build()));
    }

    private static String sufijo() {
        return UUID.randomUUID().toString().substring(0, 8);
    }
}
