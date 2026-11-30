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
@RequestMapping("/api/pedidos")
@Transactional
public class PedidoController {
    private final JdbcTemplate db;
    public PedidoController(JdbcTemplate db) { this.db=db; }
    public record Item(int produtoId,int p,int m,int g) {
        int quantidade() { return p+m+g; }
    }
    public record Compra(Integer clienteId,List<Item> itens,LocalDate prazo) {}
    public record Motivo(String motivo) {}
    public record NovoLote(int itemId,int faccaoId,int servicoId,int quantidade,LocalDate prazo,String instrucoes) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Integer> criar(HttpSession session,@RequestBody Compra compra) {
        var a=sessao(session,"lojista","representante");
        exigir(compra.itens()!=null && !compra.itens().isEmpty() && compra.itens().size()<=80,"Inclua de 1 a 80 produtos.");
        var ordenados=new TreeMap<Integer,Item>();
        for(Item item:compra.itens()) {
            exigir(item!=null && item.produtoId()>0 && item.p()>=0 && item.p()<=100000 && item.m()>=0 && item.m()<=100000 && item.g()>=0 && item.g()<=100000 && item.quantidade()>0,"Informe uma grade válida.");
            exigir(ordenados.put(item.produtoId(),item)==null,"Agrupe os tamanhos do mesmo produto em uma grade.");
        }
        int cliente=a.ator();
        Integer representante;
        if(a.papel().equals("representante")) {
            exigir(compra.clienteId()!=null,"Escolha um cliente da carteira.");
            cliente=compra.clienteId();
            obter(db,"SELECT id FROM Lojista WHERE id=? AND representante_id=?",cliente,a.ator());
            representante=a.ator();
        } else {
            var loja=obter(db,"SELECT r.id rep FROM Lojista l LEFT JOIN Representante r ON r.id=l.representante_id AND r.atacadista_id=? WHERE l.id=?",a.empresa(),cliente);
            representante=(Integer)loja.get("rep");
        }
        LocalDate hoje=LocalDate.now();
        LocalDate prazo=compra.prazo()==null ? hoje.plusDays(10) : compra.prazo();
        exigir(!prazo.isBefore(hoje),"Escolha um prazo a partir de hoje.");
        db.update("INSERT INTO Pedido (atacadista_id,lojista_id,representante_id,prazo_entrega) VALUES (?,?,?,?)",a.empresa(),cliente,representante,prazo);
        int id=db.queryForObject("SELECT LAST_INSERT_ID()",Integer.class);
        BigDecimal total=BigDecimal.ZERO;
        for(var item:ordenados.values()) {
            var produto=obter(db,"SELECT p.valor_unitario preco,e.saldo_atual saldo FROM Produto p JOIN Estoque e ON e.produto_id=p.id WHERE p.id=? AND p.atacadista_id=? FOR UPDATE",item.produtoId(),a.empresa());
            BigDecimal preco=(BigDecimal)produto.get("preco");
            total=total.add(preco.multiply(BigDecimal.valueOf(item.quantidade())));
            exigir(total.compareTo(new BigDecimal("9999999999.99"))<=0,"Valor total fora do limite por pedido.");
            int reservado=Math.min(item.quantidade(),((Number)produto.get("saldo")).intValue());
            db.update("INSERT INTO ItemPedido (pedido_id,produto_id,quantidade,valor_unitario,p,m,g,reservado) VALUES (?,?,?,?,?,?,?,?)",id,item.produtoId(),item.quantidade(),preco,item.p(),item.m(),item.g(),reservado);
        }
        return Map.of("id",id);
    }

    @PostMapping("/{id}/aprovar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void aprovar(HttpSession session,@PathVariable int id) {
        var a=sessao(session,"atacadista");
        mudou(db.update("UPDATE Pedido SET status='EM_SEPARACAO' WHERE id=? AND atacadista_id=? AND status IN ('RECEBIDO','ALERTA_ESTOQUE_BAIXO')",id,a.empresa()));
    }

    @PostMapping("/{id}/recusar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void recusar(HttpSession session,@PathVariable int id,@RequestBody Motivo body) {
        var a=sessao(session,"atacadista");
        String motivo=texto(body.motivo(),500,true);
        mudou(db.update("UPDATE Pedido SET status='RECUSADO',motivo=? WHERE id=? AND atacadista_id=? AND status IN ('RECEBIDO','ALERTA_ESTOQUE_BAIXO')",motivo,id,a.empresa()));
        var itens=db.queryForList("SELECT produto_id,reservado FROM ItemPedido WHERE pedido_id=? ORDER BY produto_id",id);
        for(var item:itens) {
            exigir(item.get("reservado")!=null,"Este pedido anterior à versão web precisa de conferência do estoque para ser recusado.");
            db.update("UPDATE Estoque SET saldo_atual=saldo_atual+? WHERE produto_id=?",item.get("reservado"),item.get("produto_id"));
        }
    }

    @PostMapping("/{id}/lotes")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Integer> distribuir(HttpSession session,@PathVariable int id,@RequestBody NovoLote lote) {
        var a=sessao(session,"atacadista");
        exigir(lote.quantidade()>0 && lote.prazo()!=null,"Informe quantidade e prazo do lote.");
        var pedido=obter(db,"SELECT status FROM Pedido WHERE id=? AND atacadista_id=? FOR UPDATE",id,a.empresa());
        exigir("EM_SEPARACAO".equals(pedido.get("status")),"Aprove o pedido antes de distribuir a produção.");
        var item=obter(db,"SELECT quantidade-COALESCE(reservado,0) produzir FROM ItemPedido WHERE id=? AND pedido_id=? FOR UPDATE",lote.itemId(),id);
        int alocado=db.queryForObject("SELECT COALESCE(SUM(quantidade_alocada),0) FROM ProducaoComplementar WHERE item_pedido_id=?",Integer.class,lote.itemId());
        exigir(lote.quantidade()<=((Number)item.get("produzir")).intValue()-alocado,"Quantidade acima das peças que faltam distribuir.");
        obter(db,"SELECT id FROM Faccao WHERE id=? AND atacadista_id=?",lote.faccaoId(),a.empresa());
        var servico=obter(db,"SELECT valor_referencia_padrao valor FROM TipoServicoCostura WHERE id=?",lote.servicoId());
        db.update("INSERT INTO ProducaoComplementar (item_pedido_id,faccao_id,tipo_servico_id,quantidade_alocada,valor_unitario_servico,prazo_retorno,instrucoes) VALUES (?,?,?,?,?,?,?)",lote.itemId(),lote.faccaoId(),lote.servicoId(),lote.quantidade(),servico.get("valor"),lote.prazo(),texto(lote.instrucoes(),1500,false));
        return Map.of("id",db.queryForObject("SELECT LAST_INSERT_ID()",Integer.class));
    }

    @PostMapping("/{id}/faturar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void faturar(HttpSession session,@PathVariable int id) {
        var a=sessao(session,"atacadista");
        var pedido=obter(db,"SELECT status FROM Pedido WHERE id=? AND atacadista_id=? FOR UPDATE",id,a.empresa());
        exigir("EM_SEPARACAO".equals(pedido.get("status")),"Aprove o pedido antes do faturamento.");
        Integer pendentes=db.queryForObject("""
            SELECT COUNT(*) FROM ItemPedido i WHERE i.pedido_id=? AND (
              (i.reservado IS NOT NULL AND i.quantidade > i.reservado + COALESCE((
                SELECT SUM(b.quantidade_produzida) FROM ProducaoComplementar b WHERE b.item_pedido_id=i.id AND b.entregue=TRUE
              ),0)) OR EXISTS (SELECT 1 FROM ProducaoComplementar b WHERE b.item_pedido_id=i.id AND b.entregue=FALSE)
            )
            """,Integer.class,id);
        exigir(pendentes==0,"Conclua a produção e registre a entrega dos lotes antes de faturar.");
        db.update("CALL sp_faturar_pedido(?)",id);
    }

    @PostMapping("/{id}/receber")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void receber(HttpSession session,@PathVariable int id) {
        var a=sessao(session,"lojista");
        var pedido=obter(db,"SELECT status FROM Pedido WHERE id=? AND lojista_id=? AND atacadista_id=? FOR UPDATE",id,a.ator(),a.empresa());
        exigir("FATURADO".equals(pedido.get("status")),"Somente pedidos expedidos podem ser recebidos.");
        db.update("CALL sp_confirmar_entrega(?)",id);
    }

    @PostMapping("/{id}/pagamento")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirmarPagamento(HttpSession session,@PathVariable int id) {
        var a=sessao(session,"atacadista");
        mudou(db.update("UPDATE Pedido SET pagamento='CONFIRMADO' WHERE id=? AND atacadista_id=? AND pagamento='EM_ANALISE' AND comprovante IS NOT NULL",id,a.empresa()));
    }

    @PostMapping("/{id}/comissao-paga")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void registrarRepasse(HttpSession session,@PathVariable int id) {
        var a=sessao(session,"atacadista");
        mudou(db.update("""
            UPDATE Comissao c JOIN Pedido p ON p.id=c.pedido_id
            SET c.status_pagamento='PAGO'
            WHERE p.id=? AND p.atacadista_id=? AND c.status_pagamento='PENDENTE'
            """,id,a.empresa()));
    }
}
