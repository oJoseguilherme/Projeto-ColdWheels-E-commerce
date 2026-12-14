package io.github.ojoseguilherme.model;

import io.quarkus.hibernate.orm.panache.PanacheEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "perfil_usuario")
public class PerfilUsuario extends PanacheEntity {

    @Column(nullable = false, unique = true, length = 120)
    public String keycloakSubject;

    @Column(length = 160)
    public String nomeCompleto;

    @Column(name = "foto_perfil_url", length = 2048)
    public String fotoPerfilUrl;

    @Column(name = "google_perfil_revisado")
    public Boolean googlePerfilRevisado;

    @Column(length = 20)
    public String cpf;

    @Column(length = 120)
    public String nomePreferencia;

    @Column(length = 250)
    public String enderecoFiscal;

    @Column(length = 100)
    public String ocupacao;

    @Column(length = 160)
    public String emailComunicacao;

    @Column(length = 30)
    public String telefone;

    @Column(length = 80)
    public String nomeUsuario;

    @Column(nullable = false)
    public boolean nomeVerificado = false;

    @Column(nullable = false)
    public boolean cpfVerificado = false;

    @Column(nullable = false)
    public boolean emailVerificado = true;

    @Column(nullable = false)
    public boolean telefoneVerificado = false;

    @Column(nullable = false)
    public boolean twoFactorAtivo = true;

    public static PerfilUsuario buscarPorSubject(String subject) {
        return find("keycloakSubject", subject).firstResult();
    }

    public static PerfilUsuario buscarPorEmail(String email) {
        if (email == null || email.isBlank()) return null;
        return find("lower(emailComunicacao) = ?1", email.trim().toLowerCase()).firstResult();
    }
}
