package com.pos.exception;

/** 401 con mensaje para el usuario (p. ej. PIN incorrecto o turno cerrado). */
public class UnauthorizedException extends RuntimeException {
    public UnauthorizedException(String message) {
        super(message);
    }
}
