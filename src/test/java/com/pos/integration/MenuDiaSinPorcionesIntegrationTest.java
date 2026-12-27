package com.pos.integration;

import com.pos.entity.Categoria;
import com.pos.entity.EstadoTurno;
import com.pos.entity.InventarioDiario;
import com.pos.entity.Producto;
import com.pos.entity.Rol;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.TurnoCaja;
import com.pos.entity.Usuario;
import com.pos.repository.CategoriaRepository;
import com.pos.repository.InventarioDiarioRepository;
import com.pos.repository.ProductoRepository;
import com.pos.repository.RolRepository;
import com.pos.repository.TurnoCajaRepository;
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
import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Platos del menú del día sin conteo de porciones (sopas). */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class MenuDiaSinPorcionesIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private RolRepository rolRepository;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private CategoriaRepository categoriaRepository;
    @Autowired private ProductoRepository productoRepository;
    @Autowired private InventarioDiarioRepository inventarioDiarioRepository;
    @Autowired private TurnoCajaRepository turnoCajaRepository;

    private String usernameCaja;
    private Long categoriaId;
    private Long sopaId;
    private Long bandejaId;

    @BeforeEach
    void setUp() {
        Rol rolCaja = rolRepository.findByNombre("CAJA")
                .orElseGet(() -> rolRepository.save(Rol.builder().nombre("CAJA").build()));
        usernameCaja = "caja_" + UUID.randomUUID().toString().substring(0, 8);
        Usuario caja = usuarioRepository.save(Usuario.builder()
                .username(usernameCaja).password("123").rol(rolCaja).activo(true).build());

        Categoria sopas = categoriaRepository.save(Categoria.builder()
                .nombre("Sopas " + UUID.randomUUID().toString().substring(0, 5)).activa(true).build());
        categoriaId = sopas.getId();

        sopaId = productoRepository.save(Producto.builder()
                .nombre("Sancocho").precio(new BigDecimal("9000.00")).activo(true).categoria(sopas)
                .tipoVenta(TipoVentaProducto.MENU_DIARIO).contarPorciones(false).build()).getId();
        bandejaId = productoRepository.save(Producto.builder()
                .nombre("Bandeja del día").precio(new BigDecimal("15000.00")).activo(true).categoria(sopas)
                .tipoVenta(TipoVentaProducto.MENU_DIARIO).build()).getId();

        turnoCajaRepository.save(TurnoCaja.builder()
                .fechaApertura(LocalDateTime.now()).montoInicial(new BigDecimal("100000.00"))
                .totalVentas(BigDecimal.ZERO).totalGastos(BigDecimal.ZERO).numeroTurno(1)
                .estado(EstadoTurno.ABIERTO).usuario(caja).build());
    }

    private void crearMenu() throws Exception {
        mockMvc.perform(post("/api/v1/menu-diario").with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk());
    }

    @Test
    void sopaEntraAlMenuSinPorcionesYSeVendeSinLimite() throws Exception {
        crearMenu();
        // Sin stockInicial: la caja solo la elige
        mockMvc.perform(post("/api/v1/inventario-diario").with(user(usernameCaja).roles("CAJA"))
                        .param("productoId", String.valueOf(sopaId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contarPorciones").value(false))
                .andExpect(jsonPath("$.agotado").value(false));

        mockMvc.perform(get("/api/v1/ventas/catalogo-hoy").with(user(usernameCaja).roles("CAJA")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.menuDiario[*].id", hasItem(sopaId.intValue())));

        // 40 sopas en una venta: no hay límite
        mockMvc.perform(post("/api/v1/ventas").with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "tipoVenta": "LOCAL", "formaPago": "EFECTIVO", "pagoEfectivo": 360000,
                                  "pagoTransferencia": 0, "detalles": [ { "productoId": %d, "cantidad": 40 } ] }
                                """.formatted(sopaId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(360000));

        InventarioDiario inv = inventarioDiarioRepository.findAll().stream()
                .filter(i -> i.getProducto().getId().equals(sopaId)).findFirst().orElseThrow();
        assertThat(inv.getStockActual()).isZero();
        assertThat(inv.getAgotado()).isFalse();

        // Reabastecer no aplica
        mockMvc.perform(post("/api/v1/inventario-diario/{id}/reabastecer", inv.getId())
                        .with(user(usernameCaja).roles("CAJA")).param("cantidad", "5"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Sancocho no lleva conteo de porciones"));
    }

    @Test
    void sopaQueNoSeEligioHoyNoSePuedeVender() throws Exception {
        crearMenu();
        mockMvc.perform(post("/api/v1/ventas").with(user(usernameCaja).roles("CAJA"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "tipoVenta": "LOCAL", "formaPago": "EFECTIVO", "pagoEfectivo": 9000,
                                  "pagoTransferencia": 0, "detalles": [ { "productoId": %d, "cantidad": 1 } ] }
                                """.formatted(sopaId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Producto no esta en el menu"));
    }

    @Test
    void platoQueCuentaPorcionesSigueExigiendoCantidad() throws Exception {
        crearMenu();
        mockMvc.perform(post("/api/v1/inventario-diario").with(user(usernameCaja).roles("CAJA"))
                        .param("productoId", String.valueOf(bandejaId)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Indica cuántas porciones hay de Bandeja del día"));
    }

    @Test
    void adminApagaElConteoDesdeProductos() throws Exception {
        mockMvc.perform(put("/api/v1/productos/{id}", bandejaId).with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "nombre": "Mute", "precio": 10000, "activo": true, "categoriaId": %d,
                                  "tipoVenta": "MENU_DIARIO", "contarPorciones": false }
                                """.formatted(categoriaId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contarPorciones").value(false));
        assertThat(productoRepository.findById(bandejaId).orElseThrow().getContarPorciones()).isFalse();

        // Siempre disponible siempre "cuenta" (el campo no aplica)
        mockMvc.perform(put("/api/v1/productos/{id}", bandejaId).with(user("admin").roles("ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                { "nombre": "Mute", "precio": 10000, "activo": true, "categoriaId": %d,
                                  "tipoVenta": "SIEMPRE_DISPONIBLE", "contarPorciones": false }
                                """.formatted(categoriaId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contarPorciones").value(true));
    }
}
