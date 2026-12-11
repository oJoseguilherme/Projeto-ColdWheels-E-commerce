package io.github.ojoseguilherme.model;

import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import io.github.ojoseguilherme.dto.DadosEnderecoLoja;
import io.quarkus.hibernate.orm.panache.PanacheEntityBase;
import jakarta.persistence.*;

@Entity
@Table(name = "endereco_loja", indexes = @Index(name = "idx_endereco_loja_titular", columnList = "titular"))
public class EnderecoLoja extends PanacheEntityBase {
    @Id @GeneratedValue(strategy = GenerationType.UUID)
    public UUID id;
    @Column(nullable = false)
    public String titular;
    @JdbcTypeCode(SqlTypes.JSON) @Column(nullable = false)
    public DadosEnderecoLoja dados;
    public boolean padrao;
}
