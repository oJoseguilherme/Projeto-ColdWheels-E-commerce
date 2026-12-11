package io.github.ojoseguilherme.model;

import java.time.Instant;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Index;
import jakarta.persistence.Table;

@Entity
@Table(
    name = "codigo_verificacao",
    indexes = {
        @Index(name = "idx_cod_verif_ident_fin", columnList = "identificador,finalidade")
    }
)
public class CodigoVerificacao extends PanacheEntity {

    @Column(nullable = false, length = 160)
    public String identificador;

    @Column(nullable = false, length = 160)
    public String destinoEmail;

    @Column(nullable = false, length = 30)
    public String canal;

    @Column(nullable = false, length = 40)
    public String finalidade;

    @Column(nullable = false, length = 128)
    public String codigoHash;

    @Column(nullable = false, length = 64)
    public String salt;

    @Column(nullable = false)
    public Instant criadoEm;

    @Column(nullable = false)
    public Instant expiraEm;

    @Column(nullable = false)
    public boolean usado = false;

    @Column(nullable = false)
    public int tentativas = 0;

    @Column(length = 500)
    public String payloadPendente;
}
