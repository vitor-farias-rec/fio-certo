# Banco de dados do Fio Certo

O Fio Certo usa **MySQL 8.x (InnoDB)** acessado por JDBC. As quatro migrações Flyway em `backend/src/main/resources/db/migration` definem **17 tabelas**, e o InnoDB permite relacionar as peças vendidas, o saldo reservado e o serviço contratado por chaves estrangeiras. As transações protegem operações que alteram várias tabelas, e as visões permitem consultar os mesmos registros para produzir relatórios.

Para instalar e rodar o projeto, veja o [README](../README.md).

## Modelo lógico

```mermaid
erDiagram
    Atacadista ||--o{ Representante : "tem"
    Atacadista ||--o{ Faccao : "contrata"
    Atacadista ||--o{ Produto : "vende"
    Atacadista ||--o{ Pedido : "recebe"
    Produto ||--|| Estoque : "saldo"
    Representante |o--o{ Lojista : "carteira"
    Lojista ||--o{ Pedido : "faz"
    Representante |o--o{ Pedido : "intermedeia"
    Pedido ||--o{ ItemPedido : "contém"
    Produto ||--o{ ItemPedido : "vendido em"
    ItemPedido ||--o{ ProducaoComplementar : "origina lotes"
    Faccao ||--o{ ProducaoComplementar : "executa"
    TipoServicoCostura ||--o{ ProducaoComplementar : "tipo de serviço"
    Pedido ||--o| Comissao : "gera"
    Representante ||--o{ Comissao : "recebe"
    Pedido ||--o| NotaFiscalSimulada : "registra"
    WebConta ||--o{ WebPerfil : "tem"
    Atacadista ||--o{ WebPerfil : "empresa"
    Atacadista ||--o{ WebConvite : "emite"
```

A tabela `Alerta` guarda `referencia_tabela` e `referencia_id` e não tem chave estrangeira: o gatilho a relaciona ao estoque pelo identificador do produto. A tabela `Usuario` é o cadastro legado do console e não se relaciona com as tabelas `Web*`.

**Como ler o modelo.** Cada item pertence a um pedido, e um pedido pode ter vários itens. Pela API, um pedido novo exige ao menos um item. O saldo pertence ao produto. Cada item registra o preço aplicado na venda, mesmo que o catálogo mude depois. Dividir o item em lotes permite contratar facções diferentes e acompanhar o prazo e o valor de cada serviço.

### Acesso por empresa

A chave composta de `WebPerfil` permite um registro por conta e papel. Um `CHECK` exige que o papel de facção, representante ou lojista aponte para o respectivo participante. Para o papel atacadista, os três vínculos opcionais ficam nulos e o vínculo com a empresa é obrigatório. Em `WebConvite`, `empresa_id` tem chave estrangeira para `Atacadista`; já o par `papel` e `ator_id` identifica o parceiro e é validado pela API.

### Venda e cobrança

O representante do pedido é opcional. Quando existe, o faturamento grava uma comissão. O comprovante do lojista e a situação do pagamento ficam em `Pedido`. A remuneração da facção fica no lote, em `ProducaoComplementar`.

## Dicionário de dados

`PK` identifica uma chave primária e `FK`, uma chave estrangeira. Nas tabelas abaixo, `id` é uma `PK INT` de incremento automático, salvo em `Estoque`, cuja PK é `produto_id`.

### Cadastro e operação

| Tabela | Campos e tipos principais | Vínculo ou restrição |
|---|---|---|
| `Atacadista` | `cnpj` CHAR(14), `estado` CHAR(2), `nome_fantasia` VARCHAR(150) | CNPJ obrigatório e único. Identifica a empresa fornecedora. |
| `Representante` | `atacadista_id` INT, `cpf` CHAR(11), `percentual_comissao` DECIMAL(5,2) | FK obrigatória para `Atacadista`. CPF único. Taxa inicial de 5,00%. |
| `Lojista` | `cnpj_cpf` VARCHAR(14), `estado` ENUM, `representante_id` INT | Documento único. Estado em PE, PB ou AL. Representante opcional. |
| `Faccao` | `atacadista_id` INT, `capacidade_produtiva_semanal` INT, `valor_referencia_peca` DECIMAL(10,2) | FK obrigatória para `Atacadista`. A capacidade semanal é informativa. |
| `Produto` | `sku` VARCHAR(30), `valor_unitario` DECIMAL(10,2), `atacadista_id` INT | SKU único. O produto pertence a um atacadista. |
| `Estoque` | `produto_id` INT, `saldo_atual` INT, `estoque_minimo` INT | `produto_id` é PK e FK para `Produto`. Um gatilho cria o saldo inicial. |
| `Pedido` | `atacadista_id`, `lojista_id` e `representante_id` INT; `prazo_entrega` DATE; `valor_total` DECIMAL(12,2) | Atacadista e lojista obrigatórios. O representante pode ser nulo. |
| `ItemPedido` | `pedido_id`, `produto_id`, `quantidade`, `p`, `m`, `g` e `reservado` INT; `subtotal` DECIMAL(12,2) | FKs obrigatórias para `Pedido` e `Produto`. `reservado` aceita nulo para itens legados. |

Na venda, `valor_unitario` e `subtotal` registram o preço e o valor da linha. O modelo separa produto e estoque, mas guarda valores históricos no item e na comissão para preservar as condições aplicadas ao pedido.

### Lote, valores e acesso

| Tabela | Campos e restrições relevantes |
|---|---|
| `TipoServicoCostura` | `id` INT (PK), `nome` VARCHAR(100) e `valor_referencia_padrao` DECIMAL(10,2). Catálogo de serviços compartilhado entre empresas. |
| `ProducaoComplementar` | `id` INT (PK). `item_pedido_id`, `faccao_id` e `tipo_servico_id` são FKs INT obrigatórias. Guarda `quantidade_alocada` e `quantidade_produzida` (INT), `prazo_retorno` (DATE) e `valor_unitario_servico` (DECIMAL(10,2)). |
| `Comissao` | `id` INT (PK), `pedido_id` INT UNIQUE e `representante_id` INT, ambos FKs obrigatórias. `valor_pedido` e `valor_comissao` são DECIMAL(12,2). `percentual_aplicado` é DECIMAL(5,2). |
| `NotaFiscalSimulada` | `id` INT (PK), `pedido_id` INT (FK obrigatória e única), `valor_total` DECIMAL(12,2), `json_simulado` JSON. É o registro simulado da venda faturada. |
| `Alerta` | `id` INT (PK), `referencia_tabela` VARCHAR(50), `referencia_id` INT, `mensagem` VARCHAR(255) e `resolvido` BOOLEAN. A geração de alertas consulta os registros ainda abertos. |
| `WebConta` | `id` INT (PK), `email` VARCHAR(254) obrigatório e único, `senha_hash` VARCHAR(160), `codigo_recuperacao_hash` BINARY(32) opcional. |
| `WebPerfil` | PK composta (`conta_id`, `papel`). `conta_id` aponta para `WebConta`. `atacadista_id` é obrigatório. `faccao_id`, `representante_id` e `lojista_id` são FKs opcionais, condicionadas ao papel. |
| `WebConvite` | `codigo_hash` BINARY(32) é a PK. `empresa_id` INT é FK. A combinação (`empresa_id`, `papel`, `ator_id`, `email`) é única. `validade` DATETIME é obrigatória. |
| `Usuario` | `id` INT (PK), `login` VARCHAR(50) obrigatório e único, `senha_hash` CHAR(64). Cadastro legado do console. |

### Índices

A migração V1 declara `idx_pedido_status` em `Pedido(status)` e `idx_lojista_estado` em `Lojista(estado)`, colunas usadas em filtros de situação e região. A escolha do plano de execução depende dos dados e pode ser inspecionada com `EXPLAIN`.

## Integridade, transações e mudanças de estado

**Envio do pedido.** A API verifica em Java que P, M e G estão entre 0 e 100.000, que a soma é positiva e que o produto aparece uma única vez no pedido. Para a grade, a V2 declara campos `INT NOT NULL` com valor inicial zero. A regra da soma positiva é aplicada pelo `PedidoController`.

**Reserva e baixa.** Na mesma transação, o serviço cria o pedido, lê produto e estoque com `SELECT … FOR UPDATE` e grava cada item. A reserva é o menor valor entre a quantidade pedida e o saldo. Se a criação falha, a transação reverte as gravações. O bloqueio protege o saldo durante reservas concorrentes.

**Gatilhos.**

| Gatilho | Quando dispara | O que faz |
|---|---|---|
| `trg_calcula_subtotal_item` | Antes de inserir um item | Multiplica a quantidade pelo preço. |
| `trg_baixa_estoque` | Depois de inserir um item | Reduz o saldo até zero e soma o subtotal ao pedido. |
| `trg_alerta_estoque_baixo` | Ao atualizar `Estoque` | Compara saldo e mínimo. Antes de inserir um alerta, consulta se já existe um registro aberto de `ESTOQUE_BAIXO` para o produto. Quando a baixa decorre de um pedido, também pode sinalizá-lo. |
| `trg_cria_estoque_inicial` | Ao inserir um produto | Cria o saldo inicial. |
| `trg_valida_idade_responsavel_faccao` | Antes de inserir uma facção | Recusa o cadastro se o responsável legal tiver menos de 18 anos. |

**Faturamento e entrega.** A API exige aprovação, cobertura das peças pedidas e entrega dos lotes antes de chamar `sp_faturar_pedido`. A procedure bloqueia o pedido, calcula a comissão se houver representante, registra a venda simulada e marca `FATURADO`. `sp_confirmar_entrega` registra o recebimento e marca `ENTREGUE`. Ambas as procedures tratam exceções com `ROLLBACK`.

### Estados armazenados e transições

| Campo | Estados e transições |
|---|---|
| `Pedido.status` (ENUM) | `RECEBIDO` ou `ALERTA_ESTOQUE_BAIXO` pode passar a `EM_SEPARACAO` por aprovação, ou a `RECUSADO` com motivo. O pedido aprovado segue para `FATURADO` e depois `ENTREGUE`. |
| Lote: `ProducaoComplementar.status` (ENUM) | `ALOCADA` passa a `EM_PRODUCAO` ao atualizar parcialmente, ou a `CONCLUIDA` ao atingir a quantidade alocada. A entrega e o pagamento do lote são marcados pelos campos BOOLEAN `entregue` e `pago`. |
| `Pedido.pagamento` (ENUM) | `PENDENTE` passa a `EM_ANALISE` com o envio do comprovante, e a `CONFIRMADO` após a conferência pelo atacadista. |

**Isolamento.** Na sessão SQL do teste com MySQL 8.0.44, `SELECT @@session.transaction_isolation` retornou `REPEATABLE-READ`. O método de criação do pedido usa `@Transactional` sem fixar um nível de isolamento próprio.

## Evolução do esquema

Ao iniciar a aplicação, o Flyway aplica em ordem as migrações pendentes. A base final reúne as alterações das quatro versões.

| Arquivo | Mudança introduzida |
|---|---|
| `V1__base.sql` | Cria as 14 tabelas iniciais, a carga de serviços, os índices, cinco gatilhos, duas procedures e as duas visões de vendas. |
| `V2__operacoes.sql` | Acrescenta grade P/M/G, reserva de saldo, recusa, comprovante, pagamento e acompanhamento dos lotes. |
| `V3__contas.sql` | Cria `WebConta` e `WebPerfil` para o acesso web e seus vínculos por empresa e papel. |
| `V4__convites.sql` | Cria `WebConvite` para vincular um novo cadastro a um parceiro da empresa, com e-mail e validade. |

## Consultas do relatório regional (RF04)

A visão `vw_vendas_por_estado` relaciona `Pedido` a `Lojista`, filtra os pedidos `FATURADO` e `ENTREGUE` e agrupa pela UF da loja. Usa `COUNT(DISTINCT p.id)` para contar os pedidos e `SUM(p.valor_total)` para somar as vendas. A visão consolida os registros de toda a base, sem separar por atacadista.

```sql
SELECT estado, total_pedidos, valor_total_vendido
FROM vw_vendas_por_estado
WHERE estado = 'PE';
```

A visão `vw_vendas_por_representante` agrupa as vendas por representante. A junção com `Comissao` usa o identificador do pedido, e `total_comissao` soma os valores calculados quando as vendas foram faturadas.

```sql
SELECT representante_id, total_pedidos,
       valor_total_vendido, total_comissao
FROM vw_vendas_por_representante
ORDER BY representante_id;
```

## Resultado reproduzido em banco de teste

O ensaio foi executado em uma base MySQL isolada, com as migrações da aplicação e uma conta nova. Os pedidos de exemplo ainda não estavam faturados, então as duas consultas retornaram zero linhas antes da venda.

**Como repetir**

1. Em uma base de teste nova, cadastre uma conta sem convite. Como representante, escolha *Loja Sol* (Caruaru/PE) e envie um pedido de *Camiseta básica* com 3 peças P, 5 M e 2 G. O preço é R$ 29,00 por peça, o estoque inicial do produto é zero e a taxa do representante é 5%.
2. Como atacadista, aprove o pedido e distribua as 10 peças em um lote. Como facção, informe 10 peças concluídas e confirme a entrega. Volte ao atacadista para faturar. Execute as duas consultas acima.
3. Como lojista, confirme o recebimento. Execute novamente as consultas. Se a base já contiver vendas faturadas, compare os totais com uma leitura feita antes da venda.

**Consulta por estado**

| Momento da leitura | estado | total_pedidos | valor_total_vendido |
|---|---|---|---|
| Após faturar | PE | 1 | 290.00 |
| Após receber | PE | 1 | 290.00 |

**Consulta por representante, após faturar**

| representante_id | total_pedidos | valor_total_vendido | total_comissao |
|---|---|---|---|
| 1 | 1 | 290.00 | 14.50 |

O identificador 1 pertence ao representante dessa base de teste. As dez peças totalizam R$ 290,00, e 5% desse valor correspondem a R$ 14,50. A confirmação de recebimento mantém os mesmos totais nas duas visões: o pedido muda de situação e continua sendo contado uma única vez.
