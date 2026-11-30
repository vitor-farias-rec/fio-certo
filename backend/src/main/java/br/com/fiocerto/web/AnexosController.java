package br.com.fiocerto.web;

import jakarta.servlet.http.HttpSession;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import static br.com.fiocerto.web.Operacao.*;

@RestController
@RequestMapping("/api")
public class AnexosController {
    private final JdbcTemplate db;
    public AnexosController(JdbcTemplate db) { this.db=db; }
    public record Anexo(String tipo,String base64) {}

    private static byte[] conteudo(Anexo a,boolean aceitaPdf) {
        exigir(a.base64()!=null && a.base64().length()<=1_398_104,"O arquivo deve ter até 1 MB.");
        byte[] bytes;
        try {
            bytes=Base64.getDecoder().decode(a.base64());
        } catch(IllegalArgumentException e) {
            throw erro(HttpStatus.BAD_REQUEST,"Arquivo inválido.");
        }
        exigir(bytes.length>=8 && bytes.length<=1_048_576,"Arquivo vazio ou acima de 1 MB.");
        String magic=HexFormat.of().formatHex(bytes,0,8);
        boolean valido=switch(Objects.toString(a.tipo(),"")) {
            case "image/jpeg" -> magic.startsWith("ffd8ff");
            case "image/png" -> magic.equals("89504e470d0a1a0a");
            case "application/pdf" -> aceitaPdf && magic.startsWith("255044462d");
            default -> false;
        };
        exigir(valido,aceitaPdf?"Use um arquivo PNG, JPEG ou PDF.":"Use uma imagem PNG ou JPEG.");
        return bytes;
    }
    private static Anexo resposta(Map<String,Object> row) {
        if (!(row.get("arquivo") instanceof byte[] bytes)) throw erro(HttpStatus.NOT_FOUND,"Arquivo indisponível.");
        return new Anexo((String)row.get("tipo"),Base64.getEncoder().encodeToString(bytes));
    }

    @PostMapping("/pedidos/{id}/comprovante")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void anexarComprovante(HttpSession session,@PathVariable int id,@RequestBody Anexo anexo) {
        var a=sessao(session,"lojista");
        mudou(db.update("UPDATE Pedido SET comprovante=?,comprovante_tipo=?,pagamento='EM_ANALISE' WHERE id=? AND lojista_id=? AND atacadista_id=? AND status IN ('EM_SEPARACAO','FATURADO','ENTREGUE') AND pagamento<>'CONFIRMADO'",conteudo(anexo,true),anexo.tipo(),id,a.ator(),a.empresa()));
    }

    @GetMapping("/pedidos/{id}/comprovante")
    public Anexo comprovante(HttpSession session,@PathVariable int id) {
        var a=sessao(session,"lojista","atacadista");
        String coluna=a.papel().equals("lojista")?"lojista_id":"atacadista_id";
        return resposta(obter(db,"SELECT comprovante_tipo tipo,comprovante arquivo FROM Pedido WHERE id=? AND atacadista_id=? AND "+coluna+"=?",id,a.empresa(),a.ator()));
    }

    @PostMapping("/lotes/{id}/foto")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void anexarFoto(HttpSession session,@PathVariable int id,@RequestBody Anexo anexo) {
        var a=sessao(session,"faccao");
        mudou(db.update("UPDATE ProducaoComplementar SET foto=?,foto_tipo=? WHERE id=? AND faccao_id=? AND entregue=FALSE",conteudo(anexo,false),anexo.tipo(),id,a.ator()));
    }

    @GetMapping("/lotes/{id}/foto")
    public Anexo foto(HttpSession session,@PathVariable int id) {
        var a=sessao(session,"faccao","atacadista");
        String coluna=a.papel().equals("faccao")?"b.faccao_id":"f.atacadista_id";
        return resposta(obter(db,"SELECT b.foto_tipo tipo,b.foto arquivo FROM ProducaoComplementar b JOIN Faccao f ON f.id=b.faccao_id WHERE b.id=? AND f.atacadista_id=? AND "+coluna+"=?",id,a.empresa(),a.ator()));
    }
}
