package br.com.fiocerto.web;

import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class ErrosController {
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String,String>> regra(ResponseStatusException erro) {
        var mensagem = erro.getReason() == null ? "Verifique os dados informados." : erro.getReason();
        return ResponseEntity.status(erro.getStatusCode()).body(Map.of("message", mensagem));
    }

    @ExceptionHandler(DuplicateKeyException.class)
    public ResponseEntity<Map<String,String>> duplicado() {
        return ResponseEntity.status(409).body(Map.of("message", "Já existe um cadastro com esse identificador."));
    }
}
