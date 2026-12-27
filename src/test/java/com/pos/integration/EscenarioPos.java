package com.pos.integration;

import com.jayway.jsonpath.JsonPath;
import com.pos.entity.Categoria;
import com.pos.entity.EstadoTurno;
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
import com.pos.service.ImpresoraTtermicaService;
import jakarta.persistence.EntityManager;
import jakarta.transaction.Transactional;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Turno abierto con $100.000 de base, un usuario por rol, un producto de $10.450 y uno de $10.000. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
abstract class EscenarioPos {

    protected static final String API = "/api/v1";
    protected static final String CLAVE = "secreto1";

    /** Nunca imprimir de verdad desde los tests. */
    @MockitoBean protected ImpresoraTtermicaService impresora;

    @Autowired protected MockMvc mockMvc;
    @Autowired protected EntityManager em;
    @Autowired protected PasswordEncoder passwordEncoder;
    @Autowired protected RolRepository rolRepository;
    @Autowired protected UsuarioRepository usuarioRepository;
    @Autowired protected CategoriaRepository categoriaRepository;
    @Autowired protected ProductoRepository productoRepository;
    @Autowired protected TipoGastoRepository tipoGastoRepository;
    @Autowired protected TurnoCajaRepository turnoCajaRepository;

    protected Usuario caja;
    protected Usuario admin;
    protected Usuario domi;
    protected Usuario mesero;
    protected Long categoriaId;
    /** $10.450: con descuento da centavos. */
    protected Long impar;
    /** $10.000 */
    protected Long gaseosa;
    protected Long tipoGastoId;
    protected TurnoCaja turno;

    @BeforeEach
    void prepararEscenario() {
        caja = crearUsuario("CAJA");
        admin = crearUsuario("ADMIN");
        domi = crearUsuario("DOMI");
        mesero = crearUsuario("MESERO");
        Categoria categoria = categoriaRepository.save(Categoria.builder().nombre("Cat " + sufijo()).activa(true).build());
        categoriaId = categoria.getId();
        impar = crearProducto("Impar", "10450", TipoVentaProducto.SIEMPRE_DISPONIBLE).getId();
        gaseosa = crearProducto("Gaseosa", "10000", TipoVentaProducto.SIEMPRE_DISPONIBLE).getId();
        tipoGastoId = tipoGastoRepository.save(TipoGasto.builder().nombre("Tipo " + sufijo()).build()).getId();
        turno = turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(LocalDateTime.now()).montoInicial(new BigDecimal("100000"))
                .totalVentas(BigDecimal.ZERO).totalGastos(BigDecimal.ZERO).numeroTurno(1)
                .estado(EstadoTurno.ABIERTO).usuario(caja).build());
    }

    protected static String sufijo() {
        return UUID.randomUUID().toString().substring(0, 8);
    }

    protected Usuario crearUsuario(String rol) {
        Rol r = rolRepository.findByNombre(rol).orElseGet(() -> rolRepository.save(Rol.builder().nombre(rol).build()));
        return usuarioRepository.save(Usuario.builder().username(rol.toLowerCase() + "_" + sufijo())
                .password(passwordEncoder.encode(CLAVE)).rol(r).activo(true).build());
    }

    protected Producto crearProducto(String nombre, String precio, TipoVentaProducto tipo) {
        return productoRepository.save(Producto.builder().nombre(nombre + " " + sufijo()).precio(new BigDecimal(precio))
                .activo(true).categoria(categoriaRepository.findById(categoriaId).orElseThrow()).tipoVenta(tipo).build());
    }

    // ─── Peticiones ─────────────────────────────────────────────────

    protected ResultActions enviar(MockHttpServletRequestBuilder peticion, Usuario quien, String cuerpo) throws Exception {
        if (quien != null) peticion.with(user(quien.getUsername()).roles(quien.getRol().getNombre()));
        if (cuerpo != null) peticion.contentType(MediaType.APPLICATION_JSON).content(cuerpo);
        ResultActions resultado = mockMvc.perform(peticion);
        em.flush();
        return resultado;
    }

    protected ResultActions ver(String ruta, Usuario quien) throws Exception {
        return enviar(get(API + ruta), quien, null);
    }

    protected ResultActions crear(String ruta, Usuario quien, String cuerpo) throws Exception {
        return enviar(post(API + ruta), quien, cuerpo);
    }

    protected ResultActions cambiar(String ruta, Usuario quien, String cuerpo) throws Exception {
        return enviar(put(API + ruta), quien, cuerpo);
    }

    protected ResultActions borrar(String ruta, Usuario quien) throws Exception {
        return enviar(delete(API + ruta), quien, null);
    }

    protected static String venta(Long producto, int cantidad, String datos) {
        return """
                { "tipoVenta": "LOCAL", "formaPago": "EFECTIVO", %s, "detalles": [ { "productoId": %d, "cantidad": %d } ] }
                """.formatted(datos, producto, cantidad);
    }

    /** Venta de contado en efectivo de una gaseosa ($10.000). */
    protected long vender() throws Exception {
        return id(crear("/ventas", caja, venta(gaseosa, 1, "\"pagoEfectivo\": 10000")));
    }

    protected long gastar(int monto) throws Exception {
        return id(crear("/gastos-caja", caja, """
                { "descripcion": "Hielo", "montoEfectivo": %d, "montoTransferencia": 0, "tipoGastoId": %d }
                """.formatted(monto, tipoGastoId)));
    }

    protected static long id(ResultActions resultado) throws Exception {
        return ((Number) leer(resultado.andExpect(status().isOk()), "$.id")).longValue();
    }

    protected static <T> T leer(ResultActions resultado, String ruta) throws Exception {
        return JsonPath.read(resultado.andReturn().getResponse().getContentAsString(), ruta);
    }

    protected BigDecimal esperadoEnCaja() throws Exception {
        return new BigDecimal(leer(ver("/turnos/activo", caja), "$.esperado").toString());
    }

    protected void cerrarTurno(BigDecimal contado, String observacion) throws Exception {
        crear("/turnos/cerrar", caja, """
                { "efectivoContado": %s, "transferenciasVerificadas": 0, "observacionCierre": "%s" }
                """.formatted(contado, observacion)).andExpect(status().isOk());
    }

    protected TurnoCaja turnoGuardado() {
        em.flush();
        em.clear();
        return turnoCajaRepository.findById(turno.getId()).orElseThrow();
    }
}
