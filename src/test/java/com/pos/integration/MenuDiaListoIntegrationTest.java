package com.pos.integration;

import com.pos.entity.Categoria;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.Usuario;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.ProductoRepository;
import com.pos.repository.RolRepository;
import com.pos.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.UUID;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** El armado del menú del día no se pierde al recargar: solo "Empezar a vender" lo cierra. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class MenuDiaListoIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private RolRepository rolRepository;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private CategoriaRepository categoriaRepository;
    @Autowired private ProductoRepository productoRepository;

    private String caja;
    private Long platoId;

    @BeforeEach
    void setUp() {
        Rol rolCaja = rolRepository.findByNombre("CAJA")
                .orElseGet(() -> rolRepository.save(Rol.builder().nombre("CAJA").build()));
        caja = "caja_" + UUID.randomUUID().toString().substring(0, 8);
        usuarioRepository.save(Usuario.builder().username(caja).password("123").rol(rolCaja).activo(true).build());
        Categoria cat = categoriaRepository.save(Categoria.builder()
                .nombre("Almuerzos " + UUID.randomUUID().toString().substring(0, 5)).activa(true).build());
        platoId = productoRepository.save(Producto.builder().nombre("Bandeja").precio(new BigDecimal("15000"))
                .activo(true).categoria(cat).tipoVenta(TipoVentaProducto.MENU_DIARIO).build()).getId();
    }

    private void abrirTurno() throws Exception {
        mockMvc.perform(post("/api/v1/turnos/abrir").with(user(caja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON).content("{ \"montoInicial\": 100000 }"))
                .andExpect(status().isOk());
    }

    private void agregarPlato() throws Exception {
        mockMvc.perform(post("/api/v1/inventario-diario").with(user(caja).roles("CAJA"))
                        .param("productoId", String.valueOf(platoId)).param("stockInicial", "10"))
                .andExpect(status().isOk());
    }

    @Test
    void conPlatosPeroSinEmpezarAVenderSigueEnArmado() throws Exception {
        abrirTurno();
        agregarPlato();

        // Lo que ve la caja al recargar: hay platos, pero el menú no está listo
        mockMvc.perform(get("/api/v1/menu-diario/activo").with(user(caja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.listo").value(false));

        mockMvc.perform(post("/api/v1/menu-diario/listo").with(user(caja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.listo").value(true));
        mockMvc.perform(get("/api/v1/menu-diario/activo").with(user(caja).roles("CAJA")))
                .andExpect(jsonPath("$.listo").value(true));
        // Idempotente
        mockMvc.perform(post("/api/v1/menu-diario/listo").with(user(caja).roles("CAJA")))
                .andExpect(status().isOk());
    }

    @Test
    void noSePuedeEmpezarAVenderSinPlatos() throws Exception {
        abrirTurno();
        mockMvc.perform(post("/api/v1/menu-diario/listo").with(user(caja).roles("CAJA")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Agrega al menos un plato al menú de hoy"));
    }

    @Test
    void repetirLaCreacionDelMenuNoLoBorra() throws Exception {
        abrirTurno();
        agregarPlato();
        mockMvc.perform(post("/api/v1/menu-diario/listo").with(user(caja).roles("CAJA")))
                .andExpect(status().isOk());

        // Volver a pedir que se cree el menú no lo reabre ni le quita los platos
        mockMvc.perform(post("/api/v1/menu-diario").with(user(caja).roles("CAJA")))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/menu-diario/activo").with(user(caja).roles("CAJA")))
                .andExpect(jsonPath("$.listo").value(true));
        mockMvc.perform(get("/api/v1/inventario-diario").with(user(caja).roles("CAJA")))
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void sinMenuCreadoResponde204() throws Exception {
        mockMvc.perform(get("/api/v1/menu-diario/activo").with(user(caja).roles("CAJA")))
                .andExpect(status().isNoContent());
    }
}
