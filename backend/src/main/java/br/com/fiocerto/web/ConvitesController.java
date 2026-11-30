package br.com.fiocerto.web;

import jakarta.servlet.http.HttpSession;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/convites")
public class ConvitesController {
    private final JdbcTemplate db;
    public ConvitesController(JdbcTemplate db){this.db=db;}
    public record Pedido(String papel,int ator,String email){}

    static void verificarParceiro(JdbcTemplate db,int empresa,String papel,int ator){
        String sql=switch(papel==null?"":papel){
            case "representante" -> "SELECT id FROM Representante WHERE atacadista_id=? AND id=?";
            case "faccao" -> "SELECT id FROM Faccao WHERE atacadista_id=? AND id=?";
            case "lojista" -> "SELECT l.id FROM Lojista l JOIN Representante r ON r.id=l.representante_id WHERE r.atacadista_id=? AND l.id=?";
            default -> throw Operacao.erro(HttpStatus.BAD_REQUEST,"Escolha um parceiro da empresa.");
        };
        Operacao.obter(db,sql,empresa,ator);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String,String> criar(HttpSession session,@RequestBody Pedido pedido){
        var a=Operacao.sessao(session,"atacadista");
        verificarParceiro(db,a.empresa(),pedido.papel(),pedido.ator());
        String email=AuthService.email(pedido.email());
        String codigo=AuthPassword.recoveryCode();
        db.update("""
            INSERT INTO WebConvite(codigo_hash,empresa_id,papel,ator_id,email,validade)
            VALUES (?,?,?,?,?,DATE_ADD(CURRENT_TIMESTAMP,INTERVAL 48 HOUR))
            ON DUPLICATE KEY UPDATE codigo_hash=VALUES(codigo_hash),validade=VALUES(validade)
            """,AuthPassword.recoveryDigest(codigo),a.empresa(),pedido.papel(),pedido.ator(),email);
        return Map.of("codigo",codigo);
    }
}
