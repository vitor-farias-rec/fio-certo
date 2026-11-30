package br.com.fiocerto.web;

import java.sql.PreparedStatement;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.sql.Statement;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.regex.Pattern;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    private static final Pattern EMAIL = Pattern.compile("[^\\s@]+@[^\\s@]+\\.[^\\s@]+");
    private final JdbcTemplate db;

    public AuthService(JdbcTemplate db) { this.db = db; }

    public record Account(int id, String name, String email, List<String> roles, String role,
                          @JsonInclude(JsonInclude.Include.NON_NULL) String recoveryCode) {}
    public record Ticket(int uid, int version, String recoveryCode) {}
    public record Grant(int actor, int workspace) {}
    private record Credential(int id, String hash, int version) {}

    @Transactional
    public Ticket register(String rawEmail, String password, String rawName, String convite) {
        String address = email(rawEmail);
        String name = rawName == null ? "" : rawName.strip();
        if (name.isBlank() || name.length() > 150) throw invalid("Informe um nome de até 150 caracteres.");
        checkPassword(password);
        String recoveryCode = AuthPassword.recoveryCode();
        int uid;
        try {
            uid = insert("INSERT INTO WebConta (nome,email,senha_hash,codigo_recuperacao_hash) VALUES (?,?,?,?)",
                    name, address, AuthPassword.encode(password), AuthPassword.recoveryDigest(recoveryCode));
        } catch (DuplicateKeyException duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Não foi possível criar uma conta com este e-mail.");
        }
        if(convite==null || convite.isBlank())createWorkspace(uid);
        else aceitarConvite(uid,address,convite.strip());
        return new Ticket(uid, 1, recoveryCode);
    }

    public Ticket login(String rawEmail, String password) {
        String address = email(rawEmail);
        if (password == null || password.length() > 128) throw denied();
        List<Credential> rows = db.query("SELECT id,senha_hash,versao_credencial FROM WebConta WHERE email=?",
                (rs,n) -> new Credential(rs.getInt(1), rs.getString(2), rs.getInt(3)), address);
        Credential credential = rows.isEmpty() ? new Credential(0, AuthPassword.DUMMY, 0) : rows.get(0);
        if (!AuthPassword.matches(password, credential.hash()) || credential.id() == 0) throw denied();
        return new Ticket(credential.id(), credential.version(), null);
    }

    @Transactional
    public Ticket recover(String rawEmail, String recoveryCode, String newPassword) {
        String address = email(rawEmail);
        checkPassword(newPassword);
        var denied = new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou código de recuperação inválidos.");
        if (recoveryCode == null || !recoveryCode.matches("[A-Za-z0-9_-]{32}")) throw denied;
        byte[] currentHash = AuthPassword.recoveryDigest(recoveryCode);
        var ids = db.queryForList("SELECT id FROM WebConta WHERE email=? AND codigo_recuperacao_hash=? FOR UPDATE",
                Integer.class, address, currentHash);
        if (ids.isEmpty()) throw denied;
        int uid = ids.get(0);
        String nextCode = AuthPassword.recoveryCode();
        db.update("""
                UPDATE WebConta SET senha_hash=?, codigo_recuperacao_hash=?, versao_credencial=versao_credencial+1
                WHERE id=?
                """, AuthPassword.encode(newPassword), AuthPassword.recoveryDigest(nextCode), uid);
        int version = db.queryForObject("SELECT versao_credencial FROM WebConta WHERE id=?", Integer.class, uid);
        return new Ticket(uid, version, nextCode);
    }

    public boolean currentSession(int uid, int version) {
        return db.queryForObject("SELECT COUNT(*) FROM WebConta WHERE id=? AND versao_credencial=?",
                Integer.class, uid, version) == 1;
    }

    @Transactional(readOnly = true)
    public Account describe(int uid, String role, String recoveryCode) {
        List<String> roles = db.queryForList("SELECT papel FROM WebPerfil WHERE conta_id=? ORDER BY papel",
                String.class, uid);
        var accounts = db.query("SELECT nome,email FROM WebConta WHERE id=?",
                (rs,n) -> new Account(uid, rs.getString(1), rs.getString(2), roles, role, recoveryCode), uid);
        if (accounts.isEmpty()) throw denied();
        return accounts.get(0);
    }

    public Grant grant(int uid, String role) {
        var grants = db.query("""
                SELECT atacadista_id,
                    CASE papel WHEN 'faccao' THEN faccao_id WHEN 'lojista' THEN lojista_id
                        WHEN 'representante' THEN representante_id ELSE atacadista_id END AS ator
                FROM WebPerfil WHERE conta_id=? AND papel=?
                """, (rs,n) -> new Grant(rs.getInt("ator"), rs.getInt("atacadista_id")), uid, role);
        if (grants.isEmpty()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Perfil indisponível nesta conta.");
        return grants.get(0);
    }

    static String email(String value) {
        String address = value == null ? "" : value.strip().toLowerCase(Locale.ROOT);
        if (address.length() > 254 || !EMAIL.matcher(address).matches()) throw invalid("Informe um e-mail válido.");
        return address;
    }

    private void aceitarConvite(int uid,String address,String codigo) {
        var denied=new ResponseStatusException(HttpStatus.BAD_REQUEST,"Convite inválido, usado, vencido ou destinado a outro e-mail.");
        if(!codigo.matches("[A-Za-z0-9_-]{32}"))throw denied;
        byte[] hash=AuthPassword.recoveryDigest(codigo);
        var rows=db.queryForList("SELECT empresa_id,papel,ator_id FROM WebConvite WHERE codigo_hash=? AND email=? AND validade>CURRENT_TIMESTAMP FOR UPDATE",hash,address);
        if(rows.isEmpty())throw denied;
        var row=rows.get(0);
        int empresa=((Number)row.get("empresa_id")).intValue();
        int ator=((Number)row.get("ator_id")).intValue();
        String papel=row.get("papel").toString();
        ConvitesController.verificarParceiro(db,empresa,papel,ator);
        db.update("INSERT INTO WebPerfil(conta_id,papel,atacadista_id,faccao_id,representante_id,lojista_id) VALUES (?,?,?,?,?,?)",
            uid,papel,empresa,papel.equals("faccao")?ator:null,papel.equals("representante")?ator:null,papel.equals("lojista")?ator:null);
        db.update("DELETE FROM WebConvite WHERE codigo_hash=?",hash);
    }

    private static void checkPassword(String password) {
        if (password == null || password.isBlank() || password.length() < 10 || password.length() > 128)
            throw invalid("Use uma senha de 10 a 128 caracteres.");
    }

    private static ResponseStatusException invalid(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException denied() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "E-mail ou senha inválidos.");
    }

    private int insert(String sql, Object... values) {
        GeneratedKeyHolder key = new GeneratedKeyHolder();
        db.update(con -> {
            PreparedStatement st = con.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            for (int i = 0; i < values.length; i++) st.setObject(i + 1, values[i]);
            return st;
        }, key);
        return Objects.requireNonNull(key.getKey()).intValue();
    }

    // A demonstração trabalha com registros privados de cada conta. Os
    // identificadores sintéticos não representam documentos fiscais reais.
    private void createWorkspace(int uid) {
        String document = "D" + String.format(Locale.ROOT, "%010d", uid);
        int business = insert("INSERT INTO Atacadista(nome_fantasia,cnpj,cidade) VALUES ('Agreste Moda',?,'Caruaru')", document);
        int rep = insert("INSERT INTO Representante(atacadista_id,nome,cpf) VALUES (?,'João Silva',?)", business, document);
        int shop = insert("""
                INSERT INTO Lojista(nome_fantasia,cnpj_cpf,estado,cidade,representante_id,endereco)
                VALUES ('Loja Sol',?,'PE','Caruaru',?,'Rua Exemplo, 100')
                """, document, rep);
        int factory = insert("""
                INSERT INTO Faccao(atacadista_id,responsavel_legal_nome,responsavel_legal_cpf,
                    responsavel_legal_data_nascimento,endereco,cidade,capacidade_produtiva_semanal,valor_referencia_peca)
                VALUES (?,'Costura Boa Vista',?,'1988-04-15','Rua Exemplo, 42','Toritama',600,6.00)
                """, business, document);
        db.update("""
                INSERT INTO WebPerfil(conta_id,papel,atacadista_id,faccao_id,representante_id,lojista_id) VALUES
                (?,'faccao',?,?,NULL,NULL), (?,'atacadista',?,NULL,NULL,NULL),
                (?,'representante',?,NULL,?,NULL), (?,'lojista',?,NULL,NULL,?)
                """, uid,business,factory, uid,business, uid,business,rep, uid,business,shop);
        int shirt = product(business, uid, "CB", "Camiseta básica", 29, 0);
        product(business, uid, "CP", "Camiseta premium", 39, 80);
        product(business, uid, "SS", "Short de sarja", 45, 160);
        seedOrder(business, shop, rep, shirt, false);
        int item = seedOrder(business, shop, rep, shirt, true);
        db.update("""
                INSERT INTO ProducaoComplementar(item_pedido_id,faccao_id,tipo_servico_id,quantidade_alocada,
                    quantidade_produzida,valor_unitario_servico,prazo_retorno,status,etapa,instrucoes)
                SELECT ?,?,id,200,120,6.00,DATE_ADD(CURDATE(),INTERVAL 4 DAY),'EM_PRODUCAO','Costura',
                    'Costura reta e reforço nos ombros. Conferir as medidas e embalar por tamanho.'
                FROM TipoServicoCostura ORDER BY id LIMIT 1
                """, item, factory);
    }

    private int product(int business, int uid, String ref, String description, int price, int stock) {
        int id = insert("INSERT INTO Produto(atacadista_id,sku,descricao,valor_unitario) VALUES (?,?,?,?)",
                business, ref+"-D"+uid, description, price);
        db.update("UPDATE Estoque SET saldo_atual=? WHERE produto_id=?", stock, id);
        return id;
    }

    private int seedOrder(int business, int shop, int rep, int product, boolean approved) {
        int order = insert("""
                INSERT INTO Pedido(atacadista_id,lojista_id,representante_id,prazo_entrega)
                VALUES (?,?,?,DATE_ADD(CURDATE(),INTERVAL 10 DAY))
                """, business, shop, rep);
        int item = insert("""
                INSERT INTO ItemPedido(pedido_id,produto_id,quantidade,valor_unitario,p,m,g,reservado)
                VALUES (?,?,200,29.00,50,100,50,0)
                """, order, product);
        if (approved) db.update("UPDATE Pedido SET status='EM_SEPARACAO' WHERE id=?", order);
        return item;
    }
}
