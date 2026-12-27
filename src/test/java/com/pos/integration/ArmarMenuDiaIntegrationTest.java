package com.pos.integration;

import com.pos.entity.Categoria;
import com.pos.entity.InventarioDiario;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.Usuario;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.InventarioDiarioRepository;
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
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** "Empezar a vender" guarda de una vez todos los platos elegidos. */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ArmarMenuDiaIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private RolRepository rolRepository;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private CategoriaRepository categoriaRepository;
    @Autowired private ProductoRepository productoRepository;
    @Autowired private InventarioDiarioRepository inventarioRepository;

    private String caja;
    private Categoria categoria;
    private Producto bandeja;
    private Producto pollo;
    private Producto sopa;

    @BeforeEach
    void setUp() throws Exception {
        Rol rolCaja = rolRepository.findByNombre("CAJA")
                .orElseGet(() -> rolRepository.save(Rol.builder().nombre("CAJA").build()));
        caja = "caja_" + UUID.randomUUID().toString().substring(0, 8);
        usuarioRepository.save(Usuario.builder().username(caja).password("123").rol(rolCaja).activo(true).build());
        categoria = categoriaRepository.save(Categoria.builder()
                .nombre("Almuerzos " + UUID.randomUUID().toString().substring(0, 5)).activa(true).build());
        bandeja = plato("Bandeja", true);
        pollo = plato("Pollo", true);
        sopa = plato("Sopa", false);
        mockMvc.perform(post("/api/v1/turnos/abrir").with(user(caja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON).content("{ \"montoInicial\": 100000 }"))
                .andExpect(status().isOk());
    }

    private Producto plato(String nombre, boolean contar) {
        return productoRepository.save(Producto.builder().nombre(nombre).precio(new BigDecimal("15000"))
                .activo(true).categoria(categoria).tipoVenta(TipoVentaProducto.MENU_DIARIO)
                .contarPorciones(contar).build());
    }

    private static String item(Producto p, Integer porciones) {
        return "{\"productoId\":" + p.getId() + ",\"porciones\":" + porciones + "}";
    }

    private ResultActions armar(String... items) throws Exception {
        return mockMvc.perform(post("/api/v1/menu-diario/armar").with(user(caja).roles("CAJA"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"platos\":[" + String.join(",", items) + "]}"));
    }

    private ResultActions inventario() throws Exception {
        return mockMvc.perform(get("/api/v1/inventario-diario").with(user(caja).roles("CAJA")));
    }

    private void agregarSuelto(Producto p, int porciones) throws Exception {
        mockMvc.perform(post("/api/v1/inventario-diario").with(user(caja).roles("CAJA"))
                        .param("productoId", String.valueOf(p.getId())).param("stockInicial", String.valueOf(porciones)))
                .andExpect(status().isOk());
    }

    private String de(Producto p, String campo) {
        return "$[?(@.productoId==" + p.getId() + ")]." + campo;
    }

    @Test
    void guardaTodosLosPlatosYDejaElMenuListo() throws Exception {
        armar(item(bandeja, 20), item(sopa, null)).andExpect(status().isOk()).andExpect(jsonPath("$.listo").value(true));

        inventario().andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath(de(bandeja, "stockActual")).value(20))
                .andExpect(jsonPath(de(sopa, "agotado")).value(false));

        // Reintento con el menú ya listo: no cambia nada
        armar(item(pollo, 5)).andExpect(status().isOk());
        inventario().andExpect(jsonPath("$", hasSize(2)));
    }

    @Test
    void reemplazaUnArmadoAMedias() throws Exception {
        agregarSuelto(bandeja, 10);
        agregarSuelto(pollo, 10);

        armar(item(bandeja, 25)).andExpect(status().isOk());

        inventario().andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].stockInicial").value(25))
                .andExpect(jsonPath("$[0].stockActual").value(25));
    }

    @Test
    void respetaLoQueYaSeVendio() throws Exception {
        agregarSuelto(bandeja, 10);
        InventarioDiario inv = inventarioRepository.findAll().stream()
                .filter(i -> i.getProducto().getId().equals(bandeja.getId())).findFirst().orElseThrow();
        inv.setStockActual(7);
        inventarioRepository.saveAndFlush(inv);

        armar(item(pollo, 5)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("Ya se vendió Bandeja")));
    }

    @Test
    void ajustarPorcionesDescuentaLoVendido() throws Exception {
        agregarSuelto(bandeja, 10);
        InventarioDiario inv = inventarioRepository.findAll().stream()
                .filter(i -> i.getProducto().getId().equals(bandeja.getId())).findFirst().orElseThrow();
        inv.setStockActual(7);
        inventarioRepository.saveAndFlush(inv);

        armar(item(bandeja, 20)).andExpect(status().isOk());
        inventario().andExpect(jsonPath("$[0].stockActual").value(17));
    }

    @Test
    void rechazaDatosIncompletos() throws Exception {
        armar().andExpect(status().isBadRequest());
        armar(item(bandeja, 0)).andExpect(status().isBadRequest());
        armar(item(bandeja, null)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("cuántas porciones hay de Bandeja")));
    }

    @Test
    void rechazaPlatosInactivos() throws Exception {
        pollo.setActivo(false);
        productoRepository.saveAndFlush(pollo);
        armar(item(pollo, 5)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("Pollo ya no está disponible")));
    }

    @Test
    void soloLaCajaArmaElMenu() throws Exception {
        mockMvc.perform(post("/api/v1/menu-diario/armar").with(user("m").roles("MESERO"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"platos\":[" + item(bandeja, 5) + "]}"))
                .andExpect(status().isForbidden());
    }
}
