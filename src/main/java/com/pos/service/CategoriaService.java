package com.pos.service;

import com.pos.entity.Categoria;
import com.pos.repository.CategoriaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.pos.exception.ResourceNotFoundException;
import com.pos.exception.BadRequestException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoriaService {

    private final CategoriaRepository categoriaRepository;

    public Categoria crear(Categoria categoria) {
        if (categoria == null) {
            throw new BadRequestException("Categoría no puede ser nula");
        }
        categoria.setNombre(nombreLimpio(categoria.getNombre()));
        if (categoriaRepository.existsByNombreIgnoreCase(categoria.getNombre())) {
            throw nombreRepetido(categoria.getNombre());
        }
        return categoriaRepository.save(categoria);
    }

    public List<Categoria> listar() {
        return categoriaRepository.findAll();
    }

    public Categoria obtenerPorId(Long id) {
        if (id == null) {
            throw new BadRequestException("ID no puede ser nulo");
        }
        return categoriaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría no encontrada"));
    }

    public Categoria actualizar(Long id, Categoria categoria) {
        Categoria existente = obtenerPorId(id);
        String nombre = nombreLimpio(categoria.getNombre());
        if (categoriaRepository.existsByNombreIgnoreCaseAndIdNot(nombre, id)) {
            throw nombreRepetido(nombre);
        }
        existente.setNombre(nombre);
        existente.setActiva(categoria.getActiva());
        return categoriaRepository.save(existente);
    }

    private static String nombreLimpio(String nombre) {
        return nombre == null ? "" : nombre.trim().replaceAll("\\s+", " ");
    }

    private static BadRequestException nombreRepetido(String nombre) {
        return new BadRequestException("nombre", "Ya existe una categoría llamada " + nombre);
    }

    @Transactional
    public void eliminar(Long id) {
        Categoria categoria = obtenerPorId(id);
        try {
            categoriaRepository.delete(categoria);
            categoriaRepository.flush();
        } catch (DataIntegrityViolationException e) {
            throw new BadRequestException(categoria.getNombre()
                    + " tiene productos y no se puede eliminar. Pásalos primero a otra categoría.");
        }
    }
}
