# Fio Certo

Aplicação web do Projeto Integrador. O front-end usa HTML, CSS e módulos JavaScript. O Spring Boot usa Java 21, JDBC, MySQL e as regras de estoque, faturamento e comissões do projeto original.

## Usar com dados persistentes

No Windows deste projeto, execute `powershell -NoProfile -ExecutionPolicy Bypass -File .\iniciar-local.ps1` nesta pasta e abra [o Fio Certo](http://127.0.0.1:18080). O script usa o JAR compilado em `backend/target`, Java 21 e o MySQL Server 8 instalado no computador. Os dados ficam em `.local/mysql`. Execute o mesmo comando depois de reiniciar o computador. O servidor e o banco aceitam conexões apenas deste computador.

Com Docker Compose, abra um terminal nesta pasta, defina a variável de ambiente `DB_PASSWORD` com uma senha própria e execute `docker compose up --build`. Acesse [o aplicativo local](http://localhost:8080). O volume `dados` mantém o banco entre reinicializações. Para encerrar, execute `docker compose down`.

Crie sua conta, guarde o código de recuperação e escolha um perfil. Um cadastro sem convite inicia uma empresa de demonstração isolada com os quatro perfis, um catálogo, dois pedidos e um lote. Em **Perfil → Escolher perfil**, alterne entre os participantes para acompanhar a mesma operação. Para utilizar contas separadas, entre como atacadista, acesse **Perfil → Minha rede de parceiros**, selecione o parceiro e informe o e-mail dele. A pessoa usa o código no cadastro com o mesmo e-mail e recebe acesso ao perfil vinculado na empresa. O código vale por 48 horas e só pode ser utilizado uma vez.

O lojista monta uma grade por tamanho e envia o carrinho. O representante também pode montar um pedido para seu cliente. O atacadista analisa o pedido, distribui a produção em lotes e acompanha o estoque. A facção consulta a ficha técnica, registra as quantidades e confirma a entrega. Depois do faturamento, o lojista confirma o recebimento e o representante acompanha a comissão. A conferência do Pix é manual e a nota fiscal é simulada.

Com MySQL instalado diretamente, prepare um banco vazio e um usuário com permissão para as migrações, incluindo criação de gatilhos e rotinas. Se o servidor usa log binário, configure a permissão para criação de gatilhos com o administrador do banco. Configure `DB_URL`, `DB_USER` e `DB_PASSWORD`. Para testes HTTP em localhost defina `COOKIE_SECURE=false`. Dentro de `backend`, execute `mvn package` e `java -jar target/fio-certo-1.0.0.jar`. O JAR também serve as telas em localhost:8080. Em uma cópia de uma base legada, valide a equivalência com a migração V1 antes de estabelecer um baseline Flyway 1. Contas legadas e contas web têm credenciais e vínculos separados.

## Front-end na Vercel

O projeto Vercel usa `web` como diretório raiz e `node build.mjs` como comando de build. Sem `BACKEND_ORIGIN`, o site abre o protótipo navegável com os 23 frames escuros da página “Versão final”. O fluxo inicia em “Acesso — Boas-vindas”. Na versão servida pelo Spring Boot, a tela de acesso autentica o usuário e as telas dos perfis carregam os dados da API.

Para ativar o fluxo com dados reais, hospede o JAR ou a imagem construída pelo Dockerfile em um serviço Java com HTTPS e MySQL persistente. Configure as variáveis do banco no serviço Java, mantenha o cookie seguro e defina `BACKEND_ORIGIN` na Vercel com a origem HTTPS do serviço. Publique o front-end novamente. O build configura o encaminhamento de `/api` ao Spring Boot. O navegador usa a mesma origem para telas e API. A sessão fica na memória da instância Java. Use uma instância ou configure sessões compartilhadas antes de escalar horizontalmente.
