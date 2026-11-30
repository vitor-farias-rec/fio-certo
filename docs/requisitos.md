# Requisitos do Fio Certo

Este documento reúne os requisitos funcionais e não funcionais, as regras de negócio, os casos de uso e os critérios de aceitação do sistema. Para instalar e usar a aplicação, veja o [README](../README.md).

## Requisitos funcionais

| Código | Requisito | Descrição |
|---|---|---|
| RF01 | Gestão de pedidos | Registrar a venda direta ou assistida com fornecedor, lojista, itens por tamanho e prazo. O lojista consulta o total e acompanha a linha do tempo do pedido até a confirmação do recebimento. |
| RF02 | Controle de estoque | Ao enviar o pedido, reservar até o saldo disponível de cada produto. Se o atacadista recusar o pedido antes da aprovação, devolver ao estoque a quantidade reservada. Após a aprovação, o saldo a produzir pode ser distribuído em lotes. |
| RF03 | Cálculo de comissão e alerta de estoque | Exibir a previsão em *Vendas e comissões* e registrar o valor no faturamento quando houver representante vinculado. No banco, uma baixa abaixo do mínimo sinaliza o pedido e evita duplicar alertas abertos do produto. |
| RF04 | Relatórios de vendas regionais | Consultar no MySQL os pedidos faturados ou entregues, agrupados por estado do lojista ou por representante. O relatório regional é uma consulta SQL, e o painel móvel do representante mostra sua própria carteira de vendas. |
| RF05 | Gestão de produção complementar (facções) | Vincular o lote ao item do pedido, com facção, serviço, valor por peça, quantidade e prazo. A facção consulta a ficha técnica, informa o total concluído, pode anexar uma foto e confirma a entrega. O atacadista registra o pagamento do serviço. |
| RF06 | Acesso e convites | O usuário pode criar uma conta e recuperar a senha com o código de recuperação. O atacadista pode convidar um parceiro por e-mail e perfil. O parceiro informa esse e-mail e o código no cadastro para acessar os pedidos correspondentes. |
| RF07 | Conferência de pagamentos | Após a aprovação do pedido, o lojista pode anexar o comprovante em *Pagamentos*. O atacadista confere o arquivo e registra o pagamento em *Gestão*. O envio do comprovante deixa o pagamento em análise. |

## Requisitos não funcionais

| Código | Requisito | Descrição |
|---|---|---|
| RNF01 | Acesso por vínculo | Uma conta convidada deve visualizar apenas o seu perfil na empresa vinculada. O servidor verifica a sessão antes de retornar o painel. |
| RNF02 | Usabilidade móvel | Em uma tela de 390 × 844 pixels, as cinco opções do menu de cada perfil devem ser acessíveis sem rolagem horizontal. |
| RNF03 | Persistência e integridade | Pedido e itens devem ser gravados juntos. Ao sair e entrar novamente com a mesma conta, o número, a grade e o estado do pedido devem continuar disponíveis. |

## Regras de negócio

| Código | Regra | Descrição |
|---|---|---|
| RN01 | Grade | Cada produto aparece uma vez por pedido. A soma de P, M e G deve ser positiva. O servidor calcula o total com o preço do catálogo. |
| RN02 | Distribuição | O atacadista só distribui pedidos aprovados. O limite de um novo lote é a quantidade pedida menos as peças reservadas e as já distribuídas. |
| RN03 | Recebimento | O atacadista só fatura o pedido aprovado quando todas as peças estão cobertas pela reserva ou pela produção entregue e todos os lotes foram entregues. Só então o lojista confirma o recebimento. |

## Atores

| Ator | Papel no fluxo | Benefício |
|---|---|---|
| Atacadista | Analisa o pedido, aloca a produção e fatura a venda. | Consulta saldo e quantidades antes de comprometer uma entrega. |
| Lojista | Escolhe produtos por tamanho e envia o pedido ao fornecedor. | Consulta o prazo e o total, anexa o comprovante de pagamento e confirma o recebimento. |
| Representante | Registra a venda para um lojista da carteira. | Acompanha o valor e a situação da comissão por pedido faturado. |
| Facção | Recebe um lote vinculado a um item e atualiza a produção. | Confere o prazo de retorno e quanto produziu em serviços de costura. |

**Exemplo de valores.** Uma loja solicita 200 camisetas a R$ 29,00: a venda soma R$ 5.800,00 e a comissão prevista de 5% corresponde a R$ 290,00. Já os R$ 6,00 por peça de um lote remuneram a costura. Venda, comissão e serviço têm bases de cálculo distintas.

## Casos de uso

```mermaid
flowchart LR
    L(["Lojista"])
    R(["Representante"])
    A(["Atacadista"])
    F(["Facção"])

    L --- L1["Enviar pedido por grade"]
    L --- L2["Anexar comprovante de pagamento"]
    L --- L3["Confirmar recebimento do pedido"]

    R --- R1["Registrar venda para um cliente (UC01)"]
    R --- R2["Consultar comissão da venda"]

    A --- A1["Aprovar ou recusar pedido"]
    A --- A2["Conferir pagamento do lojista"]
    A --- A3["Faturar pedido"]
    A --- A4["Distribuir as peças a produzir"]

    F --- F1["Atualizar produção do lote"]
    F --- F2["Confirmar entrega do lote"]
```

**UC01: Registrar venda assistida (RF01, RF03).** O representante entra na sua carteira, escolhe um lojista, monta a grade e envia o pedido. O sistema devolve um número. O atacadista localiza esse número em *Pedidos*. Depois do faturamento, o representante consulta a comissão em *Vendas*.

**UC02: Produzir e entregar (RF02, RF05).** Com o pedido aprovado, o atacadista envia à facção o saldo a produzir. A facção consulta a ficha técnica, informa a quantidade concluída e confirma a entrega. Se ainda houver peças pendentes, o pedido aguarda produção.

## Critérios de aceitação

| Requisito e tela | Condição de teste | Resultado esperado |
|---|---|---|
| RF01 · Carrinho | Adicionar 3 P, 5 M e 2 G a R$ 29,00. | O resumo mostra 10 peças e R$ 290,00. O envio gera um número de pedido. |
| RF02 e RF05 · Produção | Aprovar 10 peças com estoque zero e distribuir 6. | Restam 4 a distribuir. Uma tentativa de alocar mais de 4 é recusada. |
| RF03 · Vendas | Faturar a venda assistida de R$ 290,00 com taxa de 5%. | A comissão vinculada ao pedido é de R$ 14,50. |
| RF04 · Consulta SQL | Consultar vendas por estado antes e depois do faturamento. | A venda faturada entra no total do estado do lojista. |
| RNF01 e RNF03 · Pedidos | Entrar novamente com a conta convidada do lojista. | O mesmo pedido permanece no histórico da loja. |

## Resultado observado no teste de integração

Uma venda de 10 camisetas percorreu aprovação, lote, entrega pela facção e faturamento. O representante consultou a comissão de R$ 14,50 e uma conta convidada de lojista consultou o pedido entregue. No navegador móvel, foram percorridas as 20 opções dos menus e o fluxo de carrinho até o rastreio.

## Escopo e restrições

A versão cobre venda por grade, produção, acompanhamento do pedido e registro manual de pagamentos. O ambiente integrado depende da API e de um MySQL persistente. A confirmação bancária automática e o rastreio por transportadora ficam fora desta versão. A demonstração pública usa dados ilustrativos.
