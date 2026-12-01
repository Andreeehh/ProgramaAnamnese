package br.com.programa.anamnese.intake;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "audit_event")
public class AuditEvent {
    @Id
    private UUID id;
    @Column(name = "tenant_id")
    private UUID tenantId;
    @Column(name = "actor_id")
    private UUID actorId;
    @Column(nullable = false, length = 40)
    private String action;
    @Column(name = "target_id")
    private UUID targetId;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected AuditEvent() {}

    public AuditEvent(UUID tenantId, UUID actorId, String action, UUID targetId, Instant createdAt) {
        this.id = UUID.randomUUID();
        this.tenantId = tenantId;
        this.actorId = actorId;
        this.action = action;
        this.targetId = targetId;
        this.createdAt = createdAt;
    }
}
