-- =====================================================================
-- Fio Certo - Schema do banco
-- =====================================================================
SET NAMES utf8mb4;

-- =====================================================================
-- DDL - TABELAS
-- =====================================================================
-- Observação geral: todas as tabelas usam ENGINE=InnoDB, o único engine
-- do MySQL com suporte completo a chaves estrangeiras (FOREIGN KEY) e a
-- transações (START TRANSACTION/COMMIT/ROLLBACK).

-- Atacadista é a entidade "raiz" do modelo: cada atacadista é um cliente
-- da plataforma, e praticamente todas as outras tabelas se relacionam
-- com ele direta ou indiretamente.
CREATE TABLE Atacadista (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome_fantasia VARCHAR(150) NOT NULL,
    razao_social VARCHAR(150),
    cnpj CHAR(14) NOT NULL UNIQUE,
    cidade VARCHAR(100) NOT NULL,
    estado CHAR(2) NOT NULL DEFAULT 'PE',
    plano_assinatura ENUM('BASICO','PROFISSIONAL','CORPORATIVO') NOT NULL DEFAULT 'BASICO',
    data_cadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Usuario é quem acessa a aplicação (login/senha) - independente de ser
-- Atacadista, Representante, Lojista ou Faccao; é só a camada de acesso
-- ao sistema, não representa nenhuma entidade de negócio.
CREATE TABLE Usuario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    login VARCHAR(50) NOT NULL UNIQUE,
    senha_hash CHAR(64) NOT NULL, -- hash SHA-256 da senha (nunca a senha em texto puro)
    data_cadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Representante comercial vinculado a um atacadista; capta pedidos junto
-- aos lojistas em nome do atacadista e recebe comissão sobre as vendas.
CREATE TABLE Representante (
    id INT AUTO_INCREMENT PRIMARY KEY,
    atacadista_id INT NOT NULL,
    nome VARCHAR(150) NOT NULL,
    cpf CHAR(11) NOT NULL UNIQUE,
    percentual_comissao DECIMAL(5,2) NOT NULL DEFAULT 5.00,
    data_cadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_representante_atacadista FOREIGN KEY (atacadista_id)
        REFERENCES Atacadista(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Lojista é o comprador B2B (a loja que revende as peças). Pode comprar
-- por meio de um representante ou diretamente do atacadista.
CREATE TABLE Lojista (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome_fantasia VARCHAR(150) NOT NULL,
    cnpj_cpf VARCHAR(14) NOT NULL UNIQUE,
    estado ENUM('PE','PB','AL') NOT NULL,
    cidade VARCHAR(100),
    representante_id INT NULL,
    data_cadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_lojista_representante FOREIGN KEY (representante_id)
        REFERENCES Representante(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Facção é a parceira de produção terceirizada (costura) do atacadista.
CREATE TABLE Faccao (
    id INT AUTO_INCREMENT PRIMARY KEY,
    atacadista_id INT NOT NULL,
    responsavel_legal_nome VARCHAR(150) NOT NULL,
    responsavel_legal_cpf CHAR(11) NOT NULL,
    responsavel_legal_data_nascimento DATE NOT NULL, -- usada por trg_valida_idade_responsavel_faccao para exigir responsável maior de idade
    endereco VARCHAR(255) NOT NULL,
    cidade VARCHAR(100) NOT NULL DEFAULT 'Toritama',
    capacidade_produtiva_semanal INT NOT NULL,    -- limite de peças/semana que a facção consegue produzir (informativo)
    valor_referencia_peca DECIMAL(10,2) NOT NULL, -- preço de referência cobrado pela facção por peça (informativo)
    data_cadastro DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_faccao_atacadista FOREIGN KEY (atacadista_id)
        REFERENCES Atacadista(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE Produto (
    id INT AUTO_INCREMENT PRIMARY KEY,
    atacadista_id INT NOT NULL,
    sku VARCHAR(30) NOT NULL UNIQUE,
    descricao VARCHAR(200) NOT NULL,
    valor_unitario DECIMAL(10,2) NOT NULL,
    CONSTRAINT fk_produto_atacadista FOREIGN KEY (atacadista_id)
        REFERENCES Atacadista(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Estoque guarda o saldo de cada produto. Relação 1:1 com Produto: o
-- próprio produto_id é a chave primária, e a linha é criada
-- automaticamente pelo trigger trg_cria_estoque_inicial.
CREATE TABLE Estoque (
    produto_id INT PRIMARY KEY,
    saldo_atual INT NOT NULL DEFAULT 0,
    estoque_minimo INT NOT NULL DEFAULT 0,
    data_atualizacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_estoque_produto FOREIGN KEY (produto_id)
        REFERENCES Produto(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Pedido é o núcleo do fluxo comercial: representa a compra feita por um
-- lojista junto a um atacadista (diretamente ou via representante).
CREATE TABLE Pedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    atacadista_id INT NOT NULL,
    lojista_id INT NOT NULL,
    representante_id INT NULL,
    data_pedido DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    prazo_entrega DATE NOT NULL,
    -- Ciclo de vida do pedido:
    --   RECEBIDO             -> pedido recém-registrado
    --   EM_SEPARACAO         -> estoque sendo separado (status intermediário; nenhum trigger deste script o define)
    --   ALERTA_ESTOQUE_BAIXO -> disparado por trg_alerta_estoque_baixo quando a baixa de estoque
    --                            de algum item deste pedido deixou o saldo do produto abaixo do mínimo
    --   FATURADO             -> nota fiscal simulada emitida e comissão calculada (sp_faturar_pedido)
    --   ENTREGUE             -> entrega confirmada pelo lojista (sp_confirmar_entrega)
    status ENUM('RECEBIDO','EM_SEPARACAO',
                'ALERTA_ESTOQUE_BAIXO','FATURADO','ENTREGUE')
        NOT NULL DEFAULT 'RECEBIDO',
    data_entrega_confirmada DATE NULL,
    valor_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    CONSTRAINT fk_pedido_atacadista FOREIGN KEY (atacadista_id)
        REFERENCES Atacadista(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pedido_lojista FOREIGN KEY (lojista_id)
        REFERENCES Lojista(id) ON DELETE RESTRICT,
    CONSTRAINT fk_pedido_representante FOREIGN KEY (representante_id)
        REFERENCES Representante(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ItemPedido é cada linha (produto + quantidade) dentro de um Pedido.
CREATE TABLE ItemPedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    produto_id INT NOT NULL,
    quantidade INT NOT NULL,
    valor_unitario DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    CONSTRAINT fk_item_pedido FOREIGN KEY (pedido_id)
        REFERENCES Pedido(id) ON DELETE CASCADE,
    CONSTRAINT fk_item_produto FOREIGN KEY (produto_id)
        REFERENCES Produto(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- TipoServicoCostura é o catálogo (compartilhado entre todos os
-- atacadistas) dos serviços que uma facção pode prestar.
CREATE TABLE TipoServicoCostura (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(100) NOT NULL,
    descricao VARCHAR(255) NULL,
    valor_referencia_padrao DECIMAL(10,2) NOT NULL DEFAULT 0.00 -- preço padrão de mercado do serviço
) ENGINE=InnoDB;

-- Dados iniciais: os tipos de serviço de costura oferecidos pelas facções do Polo.
INSERT INTO TipoServicoCostura (nome, valor_referencia_padrao) VALUES
('Confecção de Peça Inteira', 1.00),
('Embotar', 0.25),
('Travetar', 0.15),
('Colocar Bolso e Reatas', 0.20),
('Abrir Casas e Colocar Vista', 0.10);

-- Comissao é o valor devido a um representante sobre um pedido faturado.
CREATE TABLE Comissao (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL UNIQUE,
    representante_id INT NOT NULL,
    valor_pedido DECIMAL(12,2) NOT NULL,
    percentual_aplicado DECIMAL(5,2) NOT NULL,
    valor_comissao DECIMAL(12,2) NOT NULL,
    data_calculo DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    data_limite_pagamento DATE NOT NULL,
    status_pagamento ENUM('PENDENTE','PAGO') NOT NULL DEFAULT 'PENDENTE',
    CONSTRAINT fk_comissao_pedido FOREIGN KEY (pedido_id)
        REFERENCES Pedido(id) ON DELETE CASCADE,
    CONSTRAINT fk_comissao_representante FOREIGN KEY (representante_id)
        REFERENCES Representante(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- NotaFiscalSimulada representa a NF-e de venda simulada.
CREATE TABLE NotaFiscalSimulada (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL UNIQUE,
    cfop CHAR(4) NOT NULL,
    valor_total DECIMAL(12,2) NOT NULL,
    data_emissao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    json_simulado JSON NULL,
    CONSTRAINT fk_nfe_pedido FOREIGN KEY (pedido_id)
        REFERENCES Pedido(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Alerta é um log genérico de avisos operacionais, gerado pelo trigger
-- de estoque baixo.
CREATE TABLE Alerta (
    id INT AUTO_INCREMENT PRIMARY KEY,
    tipo ENUM('ESTOQUE_BAIXO') NOT NULL,
    referencia_tabela VARCHAR(50) NOT NULL,
    referencia_id INT NOT NULL,
    mensagem VARCHAR(255) NOT NULL,
    data_hora DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolvido BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB;

CREATE INDEX idx_pedido_status ON Pedido(status);
CREATE INDEX idx_lojista_estado ON Lojista(estado);

-- =====================================================================
-- TRIGGERS
-- =====================================================================
DELIMITER $$

CREATE TRIGGER trg_valida_idade_responsavel_faccao
BEFORE INSERT ON Faccao
FOR EACH ROW
BEGIN
    IF TIMESTAMPDIFF(YEAR, NEW.responsavel_legal_data_nascimento, CURDATE()) < 18 THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'Responsável legal da facção deve ser maior de idade.';
    END IF;
END$$

CREATE TRIGGER trg_cria_estoque_inicial
AFTER INSERT ON Produto
FOR EACH ROW
BEGIN
    INSERT INTO Estoque (produto_id, saldo_atual, estoque_minimo)
    VALUES (NEW.id, 0, 0);
END$$

CREATE TRIGGER trg_calcula_subtotal_item
BEFORE INSERT ON ItemPedido
FOR EACH ROW
BEGIN
    SET NEW.subtotal = NEW.quantidade * NEW.valor_unitario;
END$$

-- Trigger central do controle de estoque: a cada item incluído em um
-- pedido, dá baixa no estoque do produto correspondente.
--   - Se há saldo suficiente: apenas subtrai a quantidade pedida.
--   - Se NÃO há saldo suficiente: zera o estoque (o que dispara
--     trg_alerta_estoque_baixo, que sinaliza o pedido com
--     ALERTA_ESTOQUE_BAIXO quando aplicável).
-- Ao final, sempre soma o subtotal do item ao valor_total do pedido.
CREATE TRIGGER trg_baixa_estoque
AFTER INSERT ON ItemPedido
FOR EACH ROW
BEGIN
    DECLARE v_saldo_atual INT DEFAULT 0;
    SELECT COALESCE(saldo_atual, 0) INTO v_saldo_atual
    FROM Estoque
    WHERE produto_id = NEW.produto_id;

    SET @pedido_atual_id = NEW.pedido_id;

    IF v_saldo_atual >= NEW.quantidade THEN
        UPDATE Estoque
        SET saldo_atual = saldo_atual - NEW.quantidade
        WHERE produto_id = NEW.produto_id;
    ELSE
        UPDATE Estoque
        SET saldo_atual = 0
        WHERE produto_id = NEW.produto_id;
    END IF;

    SET @pedido_atual_id = NULL;

    UPDATE Pedido
    SET valor_total = valor_total + NEW.subtotal
    WHERE id = NEW.pedido_id;
END$$

CREATE TRIGGER trg_alerta_estoque_baixo
AFTER UPDATE ON Estoque
FOR EACH ROW
BEGIN
    IF NEW.saldo_atual < NEW.estoque_minimo THEN
        IF NOT EXISTS (
            SELECT 1 FROM Alerta
            WHERE tipo = 'ESTOQUE_BAIXO'
              AND referencia_tabela = 'Estoque'
              AND referencia_id = NEW.produto_id
              AND resolvido = FALSE
        ) THEN
            INSERT INTO Alerta (tipo, referencia_tabela, referencia_id, mensagem)
            VALUES (
                'ESTOQUE_BAIXO', 'Estoque', NEW.produto_id,
                CONCAT('Saldo do produto ', NEW.produto_id, ' abaixo do mínimo (',
                       NEW.saldo_atual, '/', NEW.estoque_minimo, ')')
            );
        END IF;
        IF @pedido_atual_id IS NOT NULL THEN
            UPDATE Pedido
            SET status = 'ALERTA_ESTOQUE_BAIXO'
            WHERE id = @pedido_atual_id
              AND status IN ('RECEBIDO','EM_SEPARACAO');
        END IF;
    END IF;
END$$

DELIMITER ;

-- =====================================================================
-- DTL - TRANSAÇÃO (FATURAMENTO, COMISSÃO E NF-e SIMULADA)
-- =====================================================================
DELIMITER $$

CREATE PROCEDURE sp_faturar_pedido(IN p_pedido_id INT)
BEGIN
    DECLARE v_lojista_estado CHAR(2);
    DECLARE v_representante_id INT;
    DECLARE v_percentual DECIMAL(5,2);
    DECLARE v_valor_total DECIMAL(12,2);
    DECLARE v_cfop CHAR(4);
    DECLARE v_status VARCHAR(30);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT p.valor_total, p.representante_id, p.status, l.estado
    INTO v_valor_total, v_representante_id, v_status, v_lojista_estado
    FROM Pedido p
    JOIN Lojista l ON l.id = p.lojista_id
    WHERE p.id = p_pedido_id
    FOR UPDATE;

    IF v_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Pedido não encontrado.';
    END IF;

    IF v_status NOT IN ('RECEBIDO', 'EM_SEPARACAO') THEN
        SIGNAL SQLSTATE '45001'
            SET MESSAGE_TEXT = 'Pedido não pode ser faturado no status atual. Só é possível faturar a partir de RECEBIDO ou EM_SEPARACAO.';
    END IF;

    IF v_representante_id IS NOT NULL THEN
        SELECT percentual_comissao INTO v_percentual
        FROM Representante WHERE id = v_representante_id;

        INSERT INTO Comissao (pedido_id, representante_id, valor_pedido,
                               percentual_aplicado, valor_comissao, data_limite_pagamento)
        VALUES (
            p_pedido_id, v_representante_id, v_valor_total, v_percentual,
            ROUND(v_valor_total * v_percentual / 100, 2),
            DATE_ADD(LAST_DAY(CURDATE()), INTERVAL 15 DAY)
        );
    END IF;

    SET v_cfop = IF(v_lojista_estado = 'PE', '5101', '6101');

    INSERT INTO NotaFiscalSimulada (pedido_id, cfop, valor_total, json_simulado)
    VALUES (
        p_pedido_id,
        v_cfop,
        v_valor_total,
        JSON_OBJECT('cfop', v_cfop, 'valor', v_valor_total, 'status', 'EMITIDA_SIMULADA')
    );

    UPDATE Pedido SET status = 'FATURADO' WHERE id = p_pedido_id;

    COMMIT;
END$$

CREATE PROCEDURE sp_confirmar_entrega(IN p_pedido_id INT)
BEGIN
    DECLARE v_status VARCHAR(30);
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT status INTO v_status
    FROM Pedido
    WHERE id = p_pedido_id
    FOR UPDATE;

    IF v_status IS NULL THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Pedido não encontrado.';
    END IF;

    IF v_status <> 'FATURADO' THEN
        SIGNAL SQLSTATE '45001'
            SET MESSAGE_TEXT = 'Só é possível confirmar entrega de pedido FATURADO.';
    END IF;

    UPDATE Pedido
    SET status = 'ENTREGUE', data_entrega_confirmada = CURDATE()
    WHERE id = p_pedido_id;

    COMMIT;
END$$

DELIMITER ;

-- =====================================================================
-- DQL - RELATÓRIOS AGREGADOS
-- =====================================================================
CREATE VIEW vw_vendas_por_estado AS
SELECT
    l.estado,
    COUNT(DISTINCT p.id) AS total_pedidos,
    SUM(p.valor_total) AS valor_total_vendido
FROM Pedido p
JOIN Lojista l ON l.id = p.lojista_id
WHERE p.status IN ('FATURADO','ENTREGUE')
GROUP BY l.estado;

CREATE VIEW vw_vendas_por_representante AS
SELECT
    r.id AS representante_id,
    r.nome,
    COUNT(DISTINCT p.id) AS total_pedidos,
    SUM(p.valor_total) AS valor_total_vendido,
    SUM(c.valor_comissao) AS total_comissao
FROM Representante r
JOIN Pedido p ON p.representante_id = r.id
LEFT JOIN Comissao c ON c.pedido_id = p.id
WHERE p.status IN ('FATURADO','ENTREGUE')
GROUP BY r.id, r.nome;

CREATE TABLE ProducaoComplementar (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_pedido_id INT NOT NULL,
    faccao_id INT NOT NULL,
    tipo_servico_id INT NOT NULL,
    quantidade_alocada INT NOT NULL,
    quantidade_produzida INT NOT NULL DEFAULT 0,
    valor_unitario_servico DECIMAL(10,2) NOT NULL,
    prazo_retorno DATE NOT NULL,
    data_alocacao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status ENUM('ALOCADA','EM_PRODUCAO','CONCLUIDA') NOT NULL DEFAULT 'ALOCADA',
    FOREIGN KEY (item_pedido_id) REFERENCES ItemPedido(id) ON DELETE CASCADE,
    FOREIGN KEY (faccao_id) REFERENCES Faccao(id) ON DELETE RESTRICT,
    FOREIGN KEY (tipo_servico_id) REFERENCES TipoServicoCostura(id) ON DELETE RESTRICT
) ENGINE=InnoDB;
