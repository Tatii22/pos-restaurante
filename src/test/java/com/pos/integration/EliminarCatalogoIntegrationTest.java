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
import jakarta.persistence.EntityManager;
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
import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Lo que ya tiene historial no se elimina y el mensaje dice qué hacer (antes: error interno). */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class EliminarCatalogoIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private EntityManager em;
    @Autowired private RolRepository rolRepository;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private CategoriaRepository categoriaRepository;
    @Autowired private ProductoRepository productoRepository;
    @Autowired private TurnoCajaRepository turnoCajaRepository;

    private Usuario admin;
    private Usuario caja;
    private Categoria categoria;
    private Producto producto;

    @BeforeEach
    void setUp() {
        admin = crearUsuario("ADMIN");
        caja = crearUsuario("CAJA");
        categoria = categoriaRepository.save(Categoria.builder().nombre("Platos " + sufijo()).activa(true).build());
        producto = productoRepository.save(Producto.builder()
                .nombre("Almuerzo").precio(new BigDecimal("12000.00")).activo(true)
                .categoria(categoria).tipoVenta(TipoVentaProducto.SIEMPRE_DISPONIBLE).build());
    }

    @Test
    void sinHistorialSeElimina() throws Exception {
        eliminar("/productos/", producto.getId()).andExpect(status().is2xxSuccessful());
        eliminar("/categorias/", categoria.getId()).andExpect(status().is2xxSuccessful());
        eliminar("/usuarios/", caja.getId()).andExpect(status().is2xxSuccessful());

        assertThat(productoRepository.findById(producto.getId())).isEmpty();
        assertThat(categoriaRepository.findById(categoria.getId())).isEmpty();
        assertThat(usuarioRepository.findById(caja.getId())).isEmpty();
    }

    @Test
    void categoriaConProductosNoSeElimina() throws Exception {
        eliminar("/categorias/", categoria.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("tiene productos")));
    }

    @Test
    void productoVendidoNoSeElimina() throws Exception {
        abrirTurno();
        mockMvc.perform(post("/api/v1/ventas").with(user(caja.getUsername()).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "tipoVenta": "LOCAL", "formaPago": "EFECTIVO", "pagoEfectivo": 12000,
                                  "pagoTransferencia": 0,
                                  "detalles": [ { "productoId": %d, "cantidad": 1 } ] }
                                """.formatted(producto.getId())))
                .andExpect(status().isOk());

        eliminar("/productos/", producto.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("Desactívalo")));
    }

    @Test
    void usuarioConTurnosNoSeElimina() throws Exception {
        abrirTurno();
        eliminar("/usuarios/", caja.getId()).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("Desactívalo")));
    }

    private ResultActions eliminar(String ruta, Long id) throws Exception {
        // Cada petición real llega con la sesión limpia: así actúa la llave foránea
        em.flush();
        em.clear();
        return mockMvc.perform(delete("/api/v1" + ruta + id).with(user(admin.getUsername()).roles("ADMIN")));
    }

    private void abrirTurno() {
        turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(LocalDateTime.now()).montoInicial(BigDecimal.ZERO)
                .totalVentas(BigDecimal.ZERO).totalGastos(BigDecimal.ZERO).numeroTurno(1)
                .estado(EstadoTurno.ABIERTO).usuario(caja).build());
    }

    private Usuario crearUsuario(String rol) {
        Rol r = rolRepository.findByNombre(rol).orElseGet(() -> rolRepository.save(Rol.builder().nombre(rol).build()));
        return usuarioRepository.save(Usuario.builder()
                .username(rol.toLowerCase() + "-" + sufijo()).password("x").activo(true).rol(r).build());
    }

    private static String sufijo() {
        return UUID.randomUUID().toString().substring(0, 8);
    }
}
