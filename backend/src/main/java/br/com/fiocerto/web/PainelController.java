package br.com.fiocerto.web;

import jakarta.servlet.http.HttpSession;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import static br.com.fiocerto.web.Operacao.*;

@RestController
@RequestMapping("/api")
public class PainelController {
    private final JdbcTemplate db;
    public PainelController(JdbcTemplate db) { this.db=db; }

    @GetMapping("/workspace")
    @Transactional(readOnly=true)
    public Map<String,Object> painel(HttpSession session) {
        var a=sessao(session,"atacadista","lojista","representante","faccao");
        var result=new LinkedHashMap<String,Object>();
        for (String nome : List.of("produtos","pedidos","lotes","clientes","faccoes","servicos","comissoes"))
            result.put(nome, List.of());
        String perfilSql=switch(a.papel()) {
            case "atacadista" -> "SELECT id,nome_fantasia nome,cidade,estado,chave_pix chavePix FROM Atacadista WHERE id=?";
            case "lojista" -> "SELECT id,nome_fantasia nome,cidade,estado,endereco,telefone FROM Lojista WHERE id=?";
            case "representante" -> "SELECT id,nome,percentual_comissao percentual FROM Representante WHERE id=?";
            default -> "SELECT id,responsavel_legal_nome nome,cidade,capacidade_produtiva_semanal capacidade FROM Faccao WHERE id=?";
        };
        result.put("perfil",obter(db,perfilSql,a.ator()));
        if (!a.papel().equals("faccao")) {
            result.put("produtos",db.queryForList("""
                SELECT p.id,p.sku,p.descricao nome,p.valor_unitario preco,e.saldo_atual estoque,
                       e.estoque_minimo minimo,p.atacadista_id atacadistaId,a.nome_fantasia atacadista
                FROM Produto p JOIN Estoque e ON e.produto_id=p.id JOIN Atacadista a ON a.id=p.atacadista_id
                WHERE p.atacadista_id=? ORDER BY p.id
                """,a.empresa()));
            result.put("pedidos",pedidos(a));
        }
        if (a.papel().equals("atacadista") || a.papel().equals("faccao"))
            result.put("lotes",lotes(a));
        if (a.papel().equals("atacadista")) {
            result.put("parceiros",db.queryForList("""
                SELECT 'faccao' papel,id,responsavel_legal_nome nome FROM Faccao WHERE atacadista_id=?
                UNION ALL SELECT 'representante',id,nome FROM Representante WHERE atacadista_id=?
                UNION ALL SELECT 'lojista',l.id,l.nome_fantasia FROM Lojista l JOIN Representante r ON l.representante_id=r.id WHERE r.atacadista_id=?
                ORDER BY nome
                """,a.empresa(),a.empresa(),a.empresa()));
            result.put("faccoes",db.queryForList("SELECT id,responsavel_legal_nome nome FROM Faccao WHERE atacadista_id=? ORDER BY nome",a.empresa()));
            result.put("servicos",db.queryForList("SELECT id,nome,valor_referencia_padrao valor FROM TipoServicoCostura ORDER BY id"));
        }
        if (a.papel().equals("representante")) {
            result.put("clientes",db.queryForList("SELECT id,nome_fantasia nome,cnpj_cpf documento,cidade,estado,telefone,endereco FROM Lojista WHERE representante_id=? ORDER BY nome",a.ator()));
        }
        if (List.of("atacadista","representante").contains(a.papel())) {
            String filtro=a.papel().equals("atacadista") ? "p.atacadista_id=?" : "c.representante_id=?";
            result.put("comissoes",db.queryForList("SELECT c.pedido_id pedidoId,c.valor_comissao valor,c.status_pagamento status,c.data_limite_pagamento vencimento FROM Comissao c JOIN Pedido p ON p.id=c.pedido_id WHERE "+filtro+" ORDER BY c.id DESC",a.ator()));
        }
        return result;
    }

    private List<Map<String,Object>> pedidos(Operacao a) {
        String filtro=switch(a.papel()) {
            case "lojista" -> "p.lojista_id=?";
            case "representante" -> "p.representante_id=?";
            default -> "p.atacadista_id=?";
        };
        String escopo=" WHERE p.atacadista_id=? AND "+filtro;
        var pedidos=db.queryForList("""
            SELECT p.id,l.id clienteId,l.nome_fantasia cliente,l.cidade,l.estado,r.nome representante,
                   atc.nome_fantasia atacadista,p.status,p.valor_total total,p.data_pedido data,
                   p.prazo_entrega prazo,p.pagamento,p.motivo,(p.comprovante IS NOT NULL) comprovante,
                   (SELECT COUNT(*) FROM ProducaoComplementar b JOIN ItemPedido i ON i.id=b.item_pedido_id WHERE i.pedido_id=p.id) lotesTotal,
                   (SELECT COUNT(*) FROM ProducaoComplementar b JOIN ItemPedido i ON i.id=b.item_pedido_id WHERE i.pedido_id=p.id AND b.entregue=TRUE) lotesEntregues,
                   CASE WHEN p.status IN ('EM_SEPARACAO','FATURADO','ENTREGUE') THEN atc.chave_pix END chavePix
            FROM Pedido p JOIN Lojista l ON l.id=p.lojista_id JOIN Atacadista atc ON atc.id=p.atacadista_id
            LEFT JOIN Representante r ON r.id=p.representante_id
            """+escopo+" ORDER BY p.id DESC",a.empresa(),a.ator());
        var itens=db.queryForList("""
            SELECT i.id,i.pedido_id pedidoId,i.produto_id produtoId,pr.descricao nome,i.quantidade,
                   i.valor_unitario preco,i.subtotal,i.p,i.m,i.g,
                   GREATEST(0,i.quantidade-COALESCE(i.reservado,0)-COALESCE((
                     SELECT SUM(l.quantidade_alocada) FROM ProducaoComplementar l WHERE l.item_pedido_id=i.id
                   ),0)) produzir
            FROM ItemPedido i JOIN Pedido p ON p.id=i.pedido_id JOIN Produto pr ON pr.id=i.produto_id
            """+escopo+" ORDER BY i.id",a.empresa(),a.ator());
        Map<Object,List<Map<String,Object>>> porPedido=new HashMap<>();
        for(var item:itens) porPedido.computeIfAbsent(item.get("pedidoId"),k->new ArrayList<>()).add(item);
        for(var pedido:pedidos) pedido.put("itens",porPedido.getOrDefault(pedido.get("id"),List.of()));
        return pedidos;
    }

    private List<Map<String,Object>> lotes(Operacao a) {
        boolean faccao=a.papel().equals("faccao");
        return db.queryForList("""
            SELECT b.id,i.pedido_id pedidoId,i.id itemId,pr.descricao produto,f.responsavel_legal_nome faccao,
                   ts.nome servico,b.quantidade_alocada quantidade,b.quantidade_produzida produzida,
                   b.prazo_retorno prazo,b.previsao,b.status,b.etapa,b.instrucoes,b.observacoes,
                   b.valor_unitario_servico valor,b.entregue,b.pago,(b.foto IS NOT NULL) foto,
                   i.p,i.m,i.g
            FROM ProducaoComplementar b JOIN Faccao f ON f.id=b.faccao_id
            JOIN TipoServicoCostura ts ON ts.id=b.tipo_servico_id JOIN ItemPedido i ON i.id=b.item_pedido_id
            JOIN Pedido p ON p.id=i.pedido_id JOIN Produto pr ON pr.id=i.produto_id
            WHERE p.atacadista_id=? AND
            """+(faccao?"b.faccao_id=?":"f.atacadista_id=?")+" ORDER BY b.prazo_retorno,b.id",a.empresa(),a.ator());
    }
}
