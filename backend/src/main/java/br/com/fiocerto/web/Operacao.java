package br.com.fiocerto.web;

import jakarta.servlet.http.HttpSession;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

record Operacao(String papel, int ator, int empresa) {
    static Operacao sessao(HttpSession s, String... permitidos) {
        synchronized (s) {
            if (!(s.getAttribute("uid") instanceof Number))
                throw erro(HttpStatus.UNAUTHORIZED, "Entre para continuar.");
            if (!(s.getAttribute("actorId") instanceof Number ator)
                    || !(s.getAttribute("workspaceId") instanceof Number empresa)
                    || !(s.getAttribute("role") instanceof String papel)
                    || !List.of(permitidos).contains(papel))
                throw erro(HttpStatus.FORBIDDEN, "Escolha um perfil autorizado.");
            return new Operacao(papel, ator.intValue(), empresa.intValue());
        }
    }

    static ResponseStatusException erro(HttpStatus status, String mensagem) {
        return new ResponseStatusException(status, mensagem);
    }

    static void exigir(boolean valido, String mensagem) {
        if (!valido) throw erro(HttpStatus.BAD_REQUEST, mensagem);
    }

    static String texto(String valor, int max, boolean obrigatorio) {
        String texto = valor == null ? "" : valor.strip();
        exigir(texto.length() <= max && (!obrigatorio || !texto.isBlank()), "Confira os campos de texto.");
        return texto;
    }

    static java.util.Map<String,Object> obter(JdbcTemplate db, String sql, Object... args) {
        var rows = db.queryForList(sql, args);
        if (rows.isEmpty()) throw erro(HttpStatus.NOT_FOUND, "Registro não encontrado neste perfil.");
        return rows.get(0);
    }

    static void mudou(int count) {
        if (count != 1) throw erro(HttpStatus.CONFLICT, "O registro mudou ou não permite esta operação.");
    }
}
