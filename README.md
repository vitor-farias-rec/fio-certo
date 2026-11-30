# Fio Certo

> Do fio à sua porta.

Sistema web com API REST para gerir **pedidos, estoque, produção terceirizada e comissões** na cadeia do atacado de confecções do Agreste pernambucano. Lojista, representante, atacadista e facção acompanham o mesmo pedido, cada um pelo seu perfil.

**[Ver a demonstração](https://fio-certo-sigma.vercel.app)** (dados ilustrativos, somente leitura) · [Como rodar](#como-rodar) · [Experimente em 5 minutos](#experimente-em-5-minutos) · [API](#api) · [Documentação](#documentação)

## Sobre o projeto

No Polo de Confecções do Agreste (Caruaru, Toritama e Santa Cruz do Capibaribe), milhares de pequenas e médias confecções vendem jeans e peças de vestuário no atacado para lojistas de Pernambuco, Paraíba e Alagoas. Boa parte ainda controla pedidos, comissões e estoque em cadernos ou planilhas soltas, o que causa ruptura de estoque, atraso nas entregas e divergência no cálculo da comissão de quem vende.

O Fio Certo reúne esses controles em um único banco de dados: o atacadista recebe pedidos, reserva estoque, distribui a produção para facções de costura, fatura a venda e acompanha a comissão do representante.

Projeto Integrador desenvolvido em equipe no curso de Análise e Desenvolvimento de Sistemas (Senac PE).

## Perfis

| Perfil | O que faz no sistema |
|---|---|
| **Lojista** | Escolhe produtos por tamanho (P, M, G), envia o pedido, anexa o comprovante de pagamento e confirma o recebimento. |
| **Representante** | Registra a venda para um lojista da sua carteira e acompanha o valor e a situação da comissão. |
| **Atacadista** | Aprova ou recusa pedidos, distribui as peças a produzir, confere pagamentos, fatura a venda e paga facções e comissões. |
| **Facção** | Consulta a ficha técnica do lote, informa a produção, anexa foto e confirma a entrega. |

## Fluxo do pedido

```mermaid
flowchart TD
    A["Lojista ou representante<br/>envia o pedido por grade"] --> B["Sistema registra o pedido<br/>e reserva o estoque disponível"]
    B --> C{"Atacadista<br/>aprova?"}
    C -- Não --> D["Pedido recusado:<br/>reserva devolvida ao estoque"]
    C -- Sim --> E{"A reserva cobre<br/>todos os itens?"}
    E -- Não --> F["Atacadista distribui o saldo<br/>em lotes para as facções"]
    F --> G["Facção atualiza a produção<br/>e entrega os lotes"]
    G --> H{"Itens cobertos e<br/>lotes entregues?"}
    H -- Não --> G
    E -- Sim --> I
    H -- Sim --> I["Atacadista fatura o pedido<br/>(registra a comissão, se houver representante)"]
    I --> J["Lojista confirma o recebimento"]
    J --> K["Pedido entregue"]
```

| Elemento | Estados e transições |
|---|---|
| **Pedido** | `RECEBIDO` ou `ALERTA_ESTOQUE_BAIXO` → `EM_SEPARACAO` (aprovação) ou `RECUSADO` (com motivo). Depois, `EM_SEPARACAO` → `FATURADO` → `ENTREGUE`. |
| **Lote de produção** | `ALOCADA` → `EM_PRODUCAO` (atualização parcial) → `CONCLUIDA` (quantidade alocada atingida). Entrega e pagamento do lote são marcados à parte. |
| **Pagamento do pedido** | `PENDENTE` → `EM_ANALISE` (lojista envia o comprovante) → `CONFIRMADO` (atacadista confere). |
| **Comissão** | `PENDENTE` → `PAGO` (atacadista registra o repasse). |

## Funcionalidades

- **Pedido por grade:** cada produto aparece uma vez por pedido, com quantidades de P, M e G. O servidor calcula o total com o preço do catálogo.
- **Reserva de estoque:** o pedido, os itens e a baixa do saldo são gravados na mesma transação, com bloqueio de linha para evitar reservas concorrentes. Uma baixa abaixo do mínimo gera um alerta, sem duplicar alertas abertos do produto.
- **Produção em lotes:** o saldo que falta pode ser dividido entre facções diferentes, cada lote com prazo e valor do serviço. O limite de um novo lote é a quantidade pedida menos o reservado e o já distribuído.
- **Faturamento e comissão:** o pedido só é faturado quando todas as peças estão cobertas por estoque ou produção entregue. O faturamento grava valor da venda, percentual, comissão e vencimento.
- **Pagamentos manuais:** o lojista anexa o comprovante, o atacadista confere. O atacadista também registra o pagamento das facções e o repasse das comissões.
- **Acesso por empresa e convites:** cada conta só enxerga a empresa e o perfil aos quais está vinculada. O atacadista convida parceiros por e-mail e perfil.
- **Relatório regional em SQL:** visões que consolidam vendas por estado do lojista e por representante.
- **Interface pensada para celular:** as cinco opções do menu de cada perfil cabem em 390 × 844 px, sem rolagem horizontal.

## Tecnologias

| Camada | Tecnologia |
|---|---|
| Back-end | Java 21, Spring Boot 3.5, JDBC (`JdbcTemplate`) |
| Banco de dados | MySQL 8.x (InnoDB), com migrações Flyway |
| Front-end | HTML, CSS e JavaScript em módulos, sem framework |
| Infraestrutura | Docker e Docker Compose; Vercel para a demonstração estática |

```mermaid
flowchart LR
    A["Interface móvel<br/>(HTML, CSS, JS)"] -- "HTTP / JSON" --> B["API Spring Boot"]
    B -- JDBC --> C[("MySQL")]
```

### Estrutura do repositório

```text
fio-certo/
├── backend/                  # API Spring Boot (Maven)
│   ├── pom.xml
│   └── src/main/
│       ├── java/br/com/fiocerto/   # controladores e regras de operação
│       └── resources/db/migration/ # migrações Flyway (V1 a V4)
├── web/                      # interface e protótipo navegável
│   ├── index.html, app.js, roles.js, *.css
│   ├── assets/               # imagens, fontes e telas do protótipo
│   └── build.mjs             # build da demonstração na Vercel
├── docs/                     # requisitos e documentação do banco
├── compose.yaml              # serviços app e banco, volume dados
├── Dockerfile                # build e empacotamento da aplicação
└── iniciar-local.ps1         # execução local no Windows, sem Docker
```

Em execução local, o Spring Boot serve a interface e a API na mesma origem.

## Como rodar

### Pré-requisitos

- **Docker Desktop** (opção recomendada). No Windows, ele exige **WSL 2** e **virtualização habilitada** na BIOS/UEFI (veja [Solução de problemas](#solução-de-problemas)).
- Alternativas sem Docker: Java 21, Maven e MySQL Server 8.

### Com Docker Compose (recomendado)

**1. Baixe o projeto**

```bash
git clone https://github.com/<vitor-farias-rec>/fio-certo.git
cd fio-certo
```

**2. Crie o arquivo `.env` com a senha do banco** (uma vez só)

O `compose.yaml` exige a variável `DB_PASSWORD` e se recusa a subir sem ela. Gere uma senha aleatória:

PowerShell (Windows):

```powershell
$b = New-Object byte[] 24
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
("DB_PASSWORD=" + [BitConverter]::ToString($b).Replace('-','')) | Set-Content .env -Encoding ascii
```

Linux ou macOS:

```bash
echo "DB_PASSWORD=$(openssl rand -hex 24)" > .env
```

O `.env` está no `.gitignore` e **não deve ser versionado**. A senha é gravada no volume do banco na primeira subida, então não gere outra depois, a menos que apague o volume (veja a solução de problemas).

**3. Suba a aplicação**

```bash
docker compose up --build
```

O primeiro build leva alguns minutos, porque baixa as imagens e as dependências do Maven. A aplicação está pronta quando o log do `app` mostra `Started FioCertoApplication`. Abra **http://localhost:8080**.

**4. Operação do dia a dia**

| O que fazer | Comando |
|---|---|
| Parar e remover os containers (os dados ficam no volume `dados`) | `docker compose down` |
| Subir de novo | `docker compose up` |
| Subir depois de alterar o código | `docker compose up --build -d` |
| Ver o estado dos serviços | `docker compose ps` |
| Ver os logs | `docker compose logs -f app` ou `docker compose logs banco` |
| Apagar tudo, inclusive o banco | `docker compose down -v` |

### No Windows, sem Docker para executar (`iniciar-local.ps1`)

Requer **Java 21 ou superior** (testado com Java 25) e **MySQL Server 8.x** instalados. O script usa o JAR compilado em `backend/target`, então compile-o antes, na raiz do projeto, de um destes jeitos:

```powershell
# Com Maven instalado
cd backend
mvn package
cd ..

# Ou, sem instalar o Maven, usando o Docker só para compilar
docker run --rm -v "${PWD}:/src" -w /src/backend maven:3.9-eclipse-temurin-21 mvn -B -DskipTests package
```

Depois execute o script:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\iniciar-local.ps1
```

Abra **http://127.0.0.1:18080** (ou http://localhost:18080). O script cria o banco em `.local/mysql`, gera as credenciais localmente (criptografadas, em `.local/`) e aceita conexões apenas deste computador. Depois de reiniciar o PC, execute só o script de novo. Para encerrar:

```powershell
Stop-Process -Id (Get-Content .local\api.pid)
Stop-Process -Id (Get-Content .local\banco.pid)
```

### Com um MySQL já instalado

Crie um banco vazio (`fiocerto`) e um usuário com permissão para executar as migrações, incluindo criação de gatilhos e rotinas. Se o servidor usa log binário, habilite `log_bin_trust_function_creators` pelo administrador do banco. Depois:

```bash
cd backend
mvn package
java -jar target/fio-certo-1.0.0.jar
```

| Variável | Padrão | Uso |
|---|---|---|
| `DB_URL` | `jdbc:mysql://localhost:3306/fiocerto` | URL JDBC do banco |
| `DB_USER` | `fiocerto` | Usuário do banco |
| `DB_PASSWORD` | (vazio) | Senha do banco |
| `PORT` | `8080` | Porta HTTP |
| `COOKIE_SECURE` | `true` | Use `false` apenas para testar por HTTP em `localhost` |

O Flyway aplica as migrações automaticamente ao iniciar.

### Solução de problemas

- **`Defina DB_PASSWORD`:** o `.env` não existe ou você não está na pasta do `compose.yaml`.
- **`Access denied for user` no app:** a senha do `.env` é diferente da gravada no volume. Rode `docker compose down -v` (apaga os dados) e suba de novo com o `.env` atual.
- **Banco ainda iniciando:** acompanhe com `docker compose logs banco`. Para ver por que o serviço Java encerrou, use `docker compose logs app`.
- **`WSL is not installed` no Docker Desktop (Windows):** em um PowerShell de administrador, rode `wsl --install --no-distribution`, reinicie o PC e abra o Docker Desktop de novo.
- **`Virtualization is disabled in firmware`:** ative a virtualização na BIOS/UEFI (*Intel Virtualization Technology* / VT-x, ou *SVM Mode* em processadores AMD).
- **Porta 8080 ocupada:** encerre o programa que a usa ou altere a porta publicada no `compose.yaml`.
- **O pedido não aparece:** confira o número e a empresa da conta. Um cadastro sem convite cria outro espaço de demonstração. Para duas pessoas acompanharem o mesmo pedido, use um convite (veja abaixo).

## Experimente em 5 minutos

1. **Envie um pedido.** Em *Criar uma conta*, cadastre-se sem convite e **guarde o código de recuperação**. Um cadastro sem convite cria uma empresa de demonstração isolada, com os quatro perfis, um catálogo, dois pedidos e um lote. Escolha **Lojista**, abra a *Camiseta básica*, informe a quantidade por tamanho e envie o carrinho. Anote o número do pedido.
2. **Produza e entregue.** Em *Perfil → Escolher perfil*, entre como **Atacadista**, aprove o pedido e distribua as peças a produzir em um lote. Como **Facção**, atualize a quantidade até concluir o lote e confirme a entrega.
3. **Fature e confira a persistência.** Como **Atacadista**, fature o pedido. Como **Lojista**, confirme o recebimento. Saia da conta, entre de novo e localize o mesmo número em *Pedidos*: o histórico fica gravado no MySQL e, no Docker, o volume `dados` o conserva entre reinicializações.

**Contas separadas para cada perfil:** entre como atacadista, abra *Perfil → Minha rede de parceiros*, selecione o parceiro e informe o e-mail dele. A pessoa usa o código no cadastro, com o mesmo e-mail, e recebe acesso ao perfil vinculado na empresa. O código vale por 48 horas e só pode ser usado uma vez.

## API

Rotas sob `/api`, com sessão por cookie (`FIOSESSAO`) e corpo em JSON. Toda requisição que não seja de leitura (`GET`, `HEAD`, `OPTIONS`) precisa do cabeçalho `X-Fio-Certo: web`; sem ele, a API responde `403`. A sessão guarda a empresa e o perfil ativo, e o servidor confere os dois em cada operação.

| Método e rota | Perfil | Descrição |
|---|---|---|
| `POST /api/auth/register`, `/login`, `/recover`, `/logout` | público | Cadastro, entrada, recuperação de senha com o código e saída |
| `GET /api/auth/me` · `POST /api/auth/role` | conta autenticada | Dados da conta · escolhe o perfil ativo |
| `GET /api/workspace` | todos | Painel do perfil ativo |
| `POST /api/pedidos` | lojista, representante | Cria o pedido por grade |
| `POST /api/pedidos/{id}/aprovar` | atacadista | Aprova (`EM_SEPARACAO`) |
| `POST /api/pedidos/{id}/recusar` | atacadista | Recusa com motivo e devolve a reserva ao estoque |
| `POST /api/pedidos/{id}/lotes` | atacadista | Distribui um lote de produção a uma facção |
| `POST /api/pedidos/{id}/faturar` | atacadista | Fatura e registra a comissão |
| `POST /api/pedidos/{id}/receber` | lojista | Confirma o recebimento (`ENTREGUE`) |
| `POST /api/pedidos/{id}/comprovante` · `GET …` | lojista · lojista, atacadista | Envia e consulta o comprovante de pagamento |
| `POST /api/pedidos/{id}/pagamento` | atacadista | Confirma o pagamento do pedido |
| `POST /api/pedidos/{id}/comissao-paga` | atacadista | Registra o repasse da comissão |
| `PATCH /api/lotes/{id}` | facção | Atualiza a quantidade produzida |
| `POST /api/lotes/{id}/entregar` | facção | Confirma a entrega do lote |
| `POST /api/lotes/{id}/pagar` | atacadista | Registra o pagamento do serviço |
| `POST /api/lotes/{id}/foto` · `GET …` | facção · facção, atacadista | Envia e consulta a foto do lote |
| `POST /api/produtos` · `PATCH /api/produtos/{id}` | atacadista | Cadastra e edita produtos |
| `POST /api/clientes` | representante | Cadastra um cliente na carteira |
| `PATCH /api/perfil` | todos | Atualiza o nome do perfil (e a chave Pix, no atacadista) |
| `POST /api/convites` | atacadista | Gera o convite para um parceiro |

### Exemplo: criar um pedido como lojista

```http
POST /api/pedidos
Content-Type: application/json
X-Fio-Certo: web

{"itens":[{"produtoId":7,"p":3,"m":5,"g":2}]}
```

Resposta de sucesso: `201 Created` com `{"id":42}`. Os números são ilustrativos, e o produto precisa pertencer ao catálogo da empresa. Para uma venda assistida, o representante envia também `clienteId`, a loja da sua carteira. O campo opcional `prazo` (data) tem padrão de 10 dias.

Erros comuns: `400` (grade inválida, como soma zero), `401` (sessão ausente ou expirada), `403` (perfil sem permissão ou cabeçalho ausente), `404` (registro não encontrado neste perfil) e `409` (o registro mudou ou não permite a operação).

## Banco de dados

O esquema tem **17 tabelas**, criadas por quatro migrações Flyway em `backend/src/main/resources/db/migration`:

| Migração | Conteúdo |
|---|---|
| `V1__base.sql` | 14 tabelas iniciais, serviços de costura, índices, 5 gatilhos, 2 procedures (`sp_faturar_pedido`, `sp_confirmar_entrega`) e 2 visões de vendas |
| `V2__operacoes.sql` | Grade P/M/G, reserva de saldo, recusa, comprovante, pagamento e acompanhamento dos lotes |
| `V3__contas.sql` | `WebConta` e `WebPerfil`, para o acesso web por empresa e perfil |
| `V4__convites.sql` | `WebConvite`, para vincular um novo cadastro a um parceiro |

Relatório regional (visões `vw_vendas_por_estado` e `vw_vendas_por_representante`):

```sql
SELECT estado, total_pedidos, valor_total_vendido
FROM vw_vendas_por_estado
WHERE estado = 'PE';

SELECT representante_id, total_pedidos, valor_total_vendido, total_comissao
FROM vw_vendas_por_representante
ORDER BY representante_id;
```

Dicionário de dados, regras de integridade e transições de estado estão em [`docs/banco-de-dados.md`](docs/banco-de-dados.md).

## Segurança

- Senhas guardadas com hash PBKDF2-HMAC-SHA256 com sal; o código de recuperação é guardado apenas como hash.
- Cookie de sessão `HttpOnly`, `SameSite=Lax` e `Secure` por padrão. A sessão expira em 30 minutos de inatividade e fica na memória da instância.
- O cabeçalho `X-Fio-Certo` é exigido em toda requisição de escrita, como defesa contra requisições forjadas de outros sites.
- As respostas de erro não expõem stack trace nem detalhes internos.
- No Docker Compose, a porta do app é publicada apenas em `127.0.0.1`, e a aplicação roda com usuário sem privilégios.
- Credenciais ficam fora do repositório (`.env`, `.local/`). Nunca versione senhas ou tokens.

## Demonstração na Vercel

O projeto Vercel usa `web` como diretório raiz e `node build.mjs` como comando de build. Sem a variável `BACKEND_ORIGIN`, o site abre o protótipo navegável, somente leitura, com dados fictícios. Para ativar o fluxo com dados reais, hospede o JAR (ou a imagem do `Dockerfile`) em um serviço Java com HTTPS e um MySQL persistente, mantenha o cookie seguro e defina `BACKEND_ORIGIN` com a origem HTTPS do serviço, sem caminho nem credenciais. Publique o front-end de novo: o build encaminha `/api` ao Spring Boot e o navegador passa a usar a mesma origem para telas e API. Como a sessão fica em memória, use uma única instância Java ou configure sessões compartilhadas antes de escalar.

## Escopo e próximos passos

**Fora desta versão:** confirmação bancária automática (a conferência do Pix é manual), nota fiscal real (a emitida é simulada) e rastreio por transportadora.

**Roadmap:**

1. **Avaliação com usuários:** observar como os quatro perfis usam a aplicação e onde há dificuldade ao montar a grade, distribuir um lote e confirmar a entrega.
2. **Hospedagem integrada:** escolher onde publicar a API e o MySQL para operar com dados persistentes pela internet.
3. **Piloto e expansão:** testar com as quatro funções, comparar as observações com os critérios de aceitação e, depois, ampliar para outras regiões.

## Documentação

- [`docs/requisitos.md`](docs/requisitos.md): requisitos funcionais e não funcionais, regras de negócio, casos de uso e critérios de aceitação.
- [`docs/banco-de-dados.md`](docs/banco-de-dados.md): modelo, dicionário de dados, integridade, transações e consultas.

## Licença e créditos

O código do projeto ainda não possui licença definida. As fontes **DM Sans** e **Alumni Sans SC**, usadas no protótipo, são distribuídas sob a SIL Open Font License; os textos das licenças estão em `web/assets/prototipo/arte/`.
