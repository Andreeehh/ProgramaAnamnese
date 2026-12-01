package br.com.programa.anamnese.identity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "tenant")
public class Tenant {

    @Id
    private UUID id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "public_token", unique = true)
    private UUID publicToken;

    protected Tenant() {
    }

    public Tenant(UUID id, String name, Instant createdAt) {
        this.id = id;
        this.name = name;
        this.createdAt = createdAt;
    }

    public UUID getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public UUID getPublicToken() {
        return publicToken;
    }

    public UUID ensurePublicToken() {
        if (publicToken == null) {
            publicToken = UUID.randomUUID();
        }
        return publicToken;
    }
}
