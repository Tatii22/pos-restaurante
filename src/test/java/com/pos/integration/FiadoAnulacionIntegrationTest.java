package com.pos.integration;

import com.jayway.jsonpath.JsonPath;
import com.pos.entity.Categoria;
import com.pos.entity.EstadoTurno;
import com.pos.entity.MedioFinanciero;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.repository.AbonoFiadoRepository;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.ProductoRepository;
import com.pos.repository.RolRepository;
import com.pos.repository.TurnoCajaRepository;
import com.pos.repository.UsuarioRepository;
import com.pos.service.CalculosFinancierosService;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Anular abonos y ventas fiadas: la deuda, el turno y los permisos. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class FiadoAnulacionIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private RolRepository rolRepository;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private CategoriaRepository categoriaRepository;
    @Autowired private ProductoRepository productoRepository;
    @Autowired private TurnoCajaRepository turnoCajaRepository;
    @Autowired private AbonoFiadoRepository abonoFiadoRepository;
    @Autowired private CalculosFinancierosService calculos;

    private String caja;
    private String admin;
    private String domi;
    private Long productoId;
    private TurnoCaja turno;

    @BeforeEach
    void setUp() {
        caja = crearUsuario("CAJA").getUsername();
        admin = crearUsuario("ADMIN").getUsername();
        domi = crearUsuario("DOMI").getUsername();
        Categoria categoria = categoriaRepository.save(Categoria.builder()
                .nombre("Platos " + UUID.randomUUID().toString().substring(0, 5)).activa(true).build());
        productoId = productoRepository.save(Producto.builder()
                .nombre("Almuerzo").precio(new BigDecimal("12000.00")).activo(true)
                .categoria(categoria).tipoVenta(TipoVentaProducto.SIEMPRE_DISPONIBLE).build()).getId();
        turno = turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(LocalDateTime.now()).montoInicial(new BigDecimal("100000.00"))
                .totalVentas(BigDecimal.ZERO).totalGastos(BigDecimal.ZERO).numeroTurno(1)
                .estado(EstadoTurno.ABIERTO)
                .usuario(usuarioRepository.findByUsername(caja).orElseThrow()).build());
    }

    @Test
    void anularAbonoDevuelveLaDeudaYSacaElDineroDelTurno() throws Exception {
        long cliente = clienteDe(ventaFiada(0));
        ventaFiada(0);
        long abono = abonar(cliente, 10000, 5000);
        verDetalle(caja, "CAJA", cliente)
                .andExpect(jsonPath("$.deudaTotal").value(9000))
                .andExpect(jsonPath("$.abonos[0].anulable").value(true))
                // Las dos ventas recibieron parte del abono
                .andExpect(jsonPath("$.ventasAnulables").isEmpty());

        anularAbono(caja, "CAJA", abono).andExpect(status().isOk())
                .andExpect(jsonPath("$.motivoAnulacion").value("Monto equivocado"))
                .andExpect(jsonPath("$.anulable").value(false));

        verDetalle(caja, "CAJA", cliente)
                .andExpect(jsonPath("$.deudaTotal").value(24000))
                .andExpect(jsonPath("$.ventasAnulables.length()").value(2));
        assertThat(totalTurno()).isEqualByComparingTo("0");
        assertThat(calculos.sumarRecaudoTurno(turno, MedioFinanciero.EFECTIVO)).isEqualByComparingTo("0");
        assertThat(calculos.sumarRecaudoTurno(turno, MedioFinanciero.TRANSFERENCIA)).isEqualByComparingTo("0");
        assertThat(abonoFiadoRepository.findByTurnoAndFechaAnulacionIsNullOrderByFechaAsc(turno)).isEmpty();

        anularAbono(caja, "CAJA", abono).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Este abono ya está anulado"));
    }

    @Test
    void laCuentaDiceDesdeCuandoDebeYQuePidio() throws Exception {
        long venta = ventaFiada(0);
        long cliente = clienteDe(venta);
        ventaFiada(0);

        verDetalle(caja, "CAJA", cliente)
                .andExpect(jsonPath("$.productosPorVenta['%d'][0].cantidad".formatted(venta)).value(1))
                .andExpect(jsonPath("$.productosPorVenta['%d'][0].nombre".formatted(venta)).isNotEmpty());
        mockMvc.perform(get("/api/v1/fiados/clientes?soloConDeuda=true").with(user(caja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].ventasPendientes").value(2))
                .andExpect(jsonPath("$[0].deudaDesde").isNotEmpty());

        // Crear otro cliente con ese teléfono avisa de quién es y no le cambia el nombre
        mockMvc.perform(post("/api/v1/fiados/clientes").with(user(caja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{ \"nombre\": \"Otra Persona\", \"telefono\": \"3001112233\" }"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.telefono").value("Ese teléfono ya es de Ana Gomez"));
        verDetalle(caja, "CAJA", cliente)
                .andExpect(jsonPath("$.nombre").value("Ana Gomez"))
                .andExpect(jsonPath("$.deudaTotal").value(24000));

        abonar(cliente, 24000, 0);
        mockMvc.perform(get("/api/v1/fiados/clientes").with(user(caja).roles("CAJA")))
                .andExpect(jsonPath("$[0].deudaDesde").isEmpty());
    }

    @Test
    void anularUnAbonoConservaLosDemas() throws Exception {
        long cliente = clienteDe(ventaFiada(4000));
        long primero = abonar(cliente, 3000, 0);
        abonar(cliente, 0, 2000);

        anularAbono(caja, "CAJA", primero).andExpect(status().isOk());

        // 12.000 − 4.000 iniciales − 2.000 del segundo abono
        verDetalle(caja, "CAJA", cliente).andExpect(jsonPath("$.deudaTotal").value(6000));
        assertThat(totalTurno()).isEqualByComparingTo("6000");
    }

    @Test
    void ventaFiadaConAbonosPosterioresExigeAnularlosPrimero() throws Exception {
        long venta = ventaFiada(0);
        long cliente = clienteDe(venta);
        long abono = abonar(cliente, 5000, 0);

        anularVenta(caja, "CAJA", venta).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Esta venta fiada ya tiene abonos. Anula primero los abonos del cliente"));

        anularAbono(caja, "CAJA", abono).andExpect(status().isOk());
        anularVenta(caja, "CAJA", venta).andExpect(status().isOk());
        verDetalle(caja, "CAJA", cliente).andExpect(jsonPath("$.deudaTotal").value(0));
        assertThat(totalTurno()).isEqualByComparingTo("0");
    }

    @Test
    void elAbonoInicialSeAnulaConSuVenta() throws Exception {
        long venta = ventaFiada(5000);
        long cliente = clienteDe(venta);
        long inicial = abonoFiadoRepository.findByTurnoAndFechaAnulacionIsNullOrderByFechaAsc(turno).get(0).getId();
        verDetalle(caja, "CAJA", cliente)
                .andExpect(jsonPath("$.abonos[0].inicial").value(true))
                .andExpect(jsonPath("$.abonos[0].anulable").value(false))
                .andExpect(jsonPath("$.ventasAnulables[0]").value(venta));

        anularAbono(caja, "CAJA", inicial).andExpect(status().isBadRequest());
        anularVenta(caja, "CAJA", venta).andExpect(status().isOk());

        assertThat(abonoFiadoRepository.findByTurnoAndFechaAnulacionIsNullOrderByFechaAsc(turno)).isEmpty();
        assertThat(totalTurno()).isEqualByComparingTo("0");
        assertThat(calculos.sumarRecaudoTurno(turno, MedioFinanciero.EFECTIVO)).isEqualByComparingTo("0");
    }

    @Test
    void elAbonoInicialAnteriorALaColumnaTambienSeAnulaConSuVenta() throws Exception {
        long venta = ventaFiada(5000);
        var inicial = abonoFiadoRepository.findByTurnoAndFechaAnulacionIsNullOrderByFechaAsc(turno).get(0);
        inicial.setVenta(null);
        abonoFiadoRepository.saveAndFlush(inicial);

        anularAbono(caja, "CAJA", inicial.getId()).andExpect(status().isBadRequest());
        anularVenta(caja, "CAJA", venta).andExpect(status().isOk());
        assertThat(abonoFiadoRepository.findById(inicial.getId()).orElseThrow().getFechaAnulacion()).isNotNull();
    }

    @Test
    void conElTurnoCerradoSoloElAdminAnula() throws Exception {
        long venta = ventaFiada(0);
        long cliente = clienteDe(venta);
        long abono = abonar(cliente, 5000, 0);
        turno.setEstado(EstadoTurno.CERRADO);
        turnoCajaRepository.saveAndFlush(turno);

        verDetalle(caja, "CAJA", cliente).andExpect(jsonPath("$.abonos[0].anulable").value(false));
        anularAbono(caja, "CAJA", abono).andExpect(status().isBadRequest());
        anularVenta(caja, "CAJA", venta).andExpect(status().isBadRequest());

        verDetalle(admin, "ADMIN", cliente).andExpect(jsonPath("$.abonos[0].anulable").value(true));
        anularAbono(admin, "ADMIN", abono).andExpect(status().isOk());
        anularVenta(admin, "ADMIN", venta).andExpect(status().isOk());
        verDetalle(admin, "ADMIN", cliente).andExpect(jsonPath("$.deudaTotal").value(0));
    }

    @Test
    void permisosYMotivo() throws Exception {
        long venta = ventaFiada(0);
        long abono = abonar(clienteDe(venta), 5000, 0);
        anularAbono(domi, "DOMI", abono).andExpect(status().isForbidden());
        anularVenta(domi, "DOMI", venta).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/fiados/abonos/{id}/anular", abono).with(user(caja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON).content("{ \"motivo\": \" \" }"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.motivo").value("Escribe el motivo"));

        // El ADMIN no anula ventas de contado
        long contado = registrarVenta("\"formaPago\": \"EFECTIVO\", \"pagoEfectivo\": 12000");
        anularVenta(admin, "ADMIN", contado).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Solo CAJA puede anular ventas"));
    }

    private Usuario crearUsuario(String rol) {
        Rol r = rolRepository.findByNombre(rol).orElseGet(() -> rolRepository.save(Rol.builder().nombre(rol).build()));
        return usuarioRepository.save(Usuario.builder()
                .username(rol.toLowerCase() + "_" + UUID.randomUUID().toString().substring(0, 8))
                .password("123").rol(r).activo(true).build());
    }

    private long ventaFiada(int pagoInicial) throws Exception {
        return registrarVenta("""
                "formaPago": "EFECTIVO", "fiado": true, "clienteNombre": "Ana Gomez",
                "telefono": "3001112233", "pagoEfectivo": %d""".formatted(pagoInicial));
    }

    private long registrarVenta(String datos) throws Exception {
        return id(mockMvc.perform(post("/api/v1/ventas").with(user(caja).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        { "tipoVenta": "LOCAL", %s, "detalles": [ { "productoId": %d, "cantidad": 1 } ] }
                        """.formatted(datos, productoId))), "$.id");
    }

    private long clienteDe(long venta) throws Exception {
        return id(mockMvc.perform(get("/api/v1/ventas/{id}", venta).with(user(caja).roles("CAJA"))), "$.clienteId");
    }

    private long abonar(long cliente, int efectivo, int transferencia) throws Exception {
        return id(mockMvc.perform(post("/api/v1/fiados/abonos").with(user(caja).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{ \"clienteId\": %d, \"montoEfectivo\": %d, \"montoTransferencia\": %d }"
                        .formatted(cliente, efectivo, transferencia))), "$.id");
    }

    private long id(ResultActions resultado, String ruta) throws Exception {
        String cuerpo = resultado.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(cuerpo, ruta)).longValue();
    }

    private ResultActions verDetalle(String usuario, String rol, long cliente) throws Exception {
        return mockMvc.perform(get("/api/v1/fiados/clientes/{id}", cliente).with(user(usuario).roles(rol)))
                .andExpect(status().isOk());
    }

    private ResultActions anularAbono(String usuario, String rol, long abono) throws Exception {
        return anular("/api/v1/fiados/abonos/{id}/anular", usuario, rol, abono);
    }

    private ResultActions anularVenta(String usuario, String rol, long venta) throws Exception {
        return anular("/api/v1/ventas/{id}/anular", usuario, rol, venta);
    }

    private ResultActions anular(String ruta, String usuario, String rol, long id) throws Exception {
        return mockMvc.perform(post(ruta, id).with(user(usuario).roles(rol))
                .contentType(MediaType.APPLICATION_JSON).content("{ \"motivo\": \"Monto equivocado\" }"));
    }

    private BigDecimal totalTurno() {
        return turnoCajaRepository.findById(turno.getId()).orElseThrow().getTotalVentas();
    }
}
