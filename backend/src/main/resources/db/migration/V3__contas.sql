-- Contas web usam uma credencial própria. O cadastro legado do console
-- continua intacto e não concede permissões sobre os dados da empresa.
CREATE TABLE WebConta (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nome VARCHAR(150) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    senha_hash VARCHAR(160) NOT NULL,
    codigo_recuperacao_hash BINARY(32),
    versao_credencial INT NOT NULL DEFAULT 1,
    criada_em TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Uma conta tem um cadastro autorizado por papel. O vínculo ao atacadista
-- limita inclusive o catálogo apresentado ao lojista.
CREATE TABLE WebPerfil (
    conta_id INT NOT NULL,
    papel ENUM('faccao','atacadista','representante','lojista') NOT NULL,
    atacadista_id INT NOT NULL,
    faccao_id INT,
    representante_id INT,
    lojista_id INT,
    PRIMARY KEY (conta_id, papel),
    FOREIGN KEY (conta_id) REFERENCES WebConta(id) ON DELETE CASCADE,
    FOREIGN KEY (atacadista_id) REFERENCES Atacadista(id),
    FOREIGN KEY (faccao_id) REFERENCES Faccao(id),
    FOREIGN KEY (representante_id) REFERENCES Representante(id),
    FOREIGN KEY (lojista_id) REFERENCES Lojista(id),
    CHECK (
        (papel = 'atacadista' AND faccao_id IS NULL AND representante_id IS NULL AND lojista_id IS NULL) OR
        (papel = 'faccao' AND faccao_id IS NOT NULL AND representante_id IS NULL AND lojista_id IS NULL) OR
        (papel = 'representante' AND representante_id IS NOT NULL AND faccao_id IS NULL AND lojista_id IS NULL) OR
        (papel = 'lojista' AND lojista_id IS NOT NULL AND faccao_id IS NULL AND representante_id IS NULL)
    )
) ENGINE=InnoDB;
