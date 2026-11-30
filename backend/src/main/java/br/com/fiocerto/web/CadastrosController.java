package br.com.fiocerto.web;

import jakarta.servlet.http.HttpSession;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import static br.com.fiocerto.web.Operacao.*;

@RestController
@RequestMapping("/api")
@Transactional
public class CadastrosController {
    private final JdbcTemplate db;
    public CadastrosController(JdbcTemplate db) { this.db=db; }
    public record Produto(String sku,String nome,BigDecimal preco,int estoque,int minimo) {}
    public record Cliente(String nome,String documento,String cidade,String estado,String telefone,String endereco) {}
    public record Perfil(String nome,String chavePix) {}
    public record Progresso(int quantidade,String etapa,LocalDate previsao,String observacoes) {}

    @PostMapping("/produtos")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Integer> cadastrar(HttpSession session,@RequestBody Produto produto) {
        return salvarProduto(sessao(session,"atacadista"),produto,null);
    }

    @PatchMapping("/produtos/{id}")
    public Map<String,Integer> editar(HttpSession session,@PathVariable int id,@RequestBody Produto produto) {
        return salvarProduto(sessao(session,"atacadista"),produto,id);
    }

    private Map<String,Integer> salvarProduto(Operacao a,Produto p,Integer id) {
        String sku=texto(p.sku(),30,true);
        String nome=texto(p.nome(),200,true);
        exigir(p.preco()!=null && p.preco().signum()>0 && p.preco().scale()<=2 && p.preco().compareTo(new BigDecimal("99999999.99"))<=0,"Informe um preço válido com até duas casas decimais.");
        exigir(p.estoque()>=0 && p.minimo()>=0,"O estoque e o mínimo precisam ser positivos ou zero.");
        if (id==null) {
            db.update("INSERT INTO Produto (atacadista_id,sku,descricao,valor_unitario) VALUES (?,?,?,?)",a.empresa(),sku,nome,p.preco());
            id=db.queryForObject("SELECT LAST_INSERT_ID()",Integer.class);
        } else {
            obter(db,"SELECT id FROM Produto WHERE id=? AND atacadista_id=? FOR UPDATE",id,a.empresa());
            db.update("UPDATE Produto SET sku=?,descricao=?,valor_unitario=? WHERE id=?",sku,nome,p.preco(),id);
        }
        db.update("UPDATE Estoque SET saldo_atual=?,estoque_minimo=? WHERE produto_id=?",p.estoque(),p.minimo(),id);
        return Map.of("id",id);
    }

    @PostMapping("/clientes")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Integer> cliente(HttpSession session,@RequestBody Cliente c) {
        var a=sessao(session,"representante");
        String doc=texto(c.documento(),20,true).replaceAll("[. /-]","");
        exigir(doc.matches("(?:[0-9]{11}|[0-9]{14})"),"Informe um CPF ou CNPJ.");
        exigir(c.estado()!=null && Set.of("PE","PB","AL").contains(c.estado()),"Selecione PE, PB ou AL.");
        db.update("INSERT INTO Lojista (nome_fantasia,cnpj_cpf,cidade,estado,representante_id,telefone,endereco) VALUES (?,?,?,?,?,?,?)",texto(c.nome(),150,true),doc,texto(c.cidade(),100,true),c.estado(),a.ator(),texto(c.telefone(),30,false),texto(c.endereco(),255,false));
        return Map.of("id",db.queryForObject("SELECT LAST_INSERT_ID()",Integer.class));
    }

    @PatchMapping("/perfil")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void perfil(HttpSession session,@RequestBody Perfil p) {
        var a=sessao(session,"lojista","faccao","representante","atacadista");
        String nome=texto(p.nome(),150,true);
        switch(a.papel()) {
            case "atacadista" -> db.update("UPDATE Atacadista SET nome_fantasia=?,chave_pix=COALESCE(?,chave_pix) WHERE id=?",nome,p.chavePix()==null?null:texto(p.chavePix(),160,false),a.ator());
            case "faccao" -> db.update("UPDATE Faccao SET responsavel_legal_nome=? WHERE id=? AND atacadista_id=?",nome,a.ator(),a.empresa());
            case "lojista" -> db.update("UPDATE Lojista SET nome_fantasia=? WHERE id=?",nome,a.ator());
            case "representante" -> db.update("UPDATE Representante SET nome=? WHERE id=? AND atacadista_id=?",nome,a.ator(),a.empresa());
            default -> throw new IllegalStateException();
        }
    }

    @PatchMapping("/lotes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void atualizar(HttpSession session,@PathVariable int id,@RequestBody Progresso p) {
        var a=sessao(session,"faccao");
        exigir(p.quantidade()>=0,"A quantidade precisa ser zero ou positiva.");
        mudou(db.update("""
            UPDATE ProducaoComplementar SET quantidade_produzida=?,status=IF(?=quantidade_alocada,'CONCLUIDA','EM_PRODUCAO'),
                   etapa=?,previsao=?,observacoes=?
            WHERE id=? AND faccao_id=? AND entregue=FALSE AND ? BETWEEN quantidade_produzida AND quantidade_alocada
            """,p.quantidade(),p.quantidade(),texto(p.etapa(),80,false),p.previsao(),texto(p.observacoes(),1000,false),id,a.ator(),p.quantidade()));
    }

    @PostMapping("/lotes/{id}/entregar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void entregar(HttpSession session,@PathVariable int id) {
        var a=sessao(session,"faccao");
        mudou(db.update("UPDATE ProducaoComplementar SET entregue=TRUE WHERE id=? AND faccao_id=? AND entregue=FALSE AND status='CONCLUIDA'",id,a.ator()));
    }

    @PostMapping("/lotes/{id}/pagar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void pagar(HttpSession session,@PathVariable int id) {
        var a=sessao(session,"atacadista");
        mudou(db.update("UPDATE ProducaoComplementar b JOIN Faccao f ON f.id=b.faccao_id SET b.pago=TRUE WHERE b.id=? AND f.atacadista_id=? AND b.entregue=TRUE AND b.pago=FALSE",id,a.empresa()));
    }
}
