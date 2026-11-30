CREATE TABLE WebConvite (
    codigo_hash BINARY(32) PRIMARY KEY,
    empresa_id INT NOT NULL,
    papel ENUM('lojista','representante','faccao') NOT NULL,
    ator_id INT NOT NULL,
    email VARCHAR(254) NOT NULL,
    validade DATETIME NOT NULL,
    UNIQUE (empresa_id, papel, ator_id, email),
    FOREIGN KEY (empresa_id) REFERENCES Atacadista(id) ON DELETE CASCADE
) ENGINE=InnoDB;
