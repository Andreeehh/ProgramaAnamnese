package br.com.programa.anamnese.queue;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import java.util.List;

@Entity
@Table(name = "queue_entry")
public class QueueEntry {

    @Id
    private UUID id;
    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;
    @Column(name = "patient_id", nullable = false)
    private UUID patientId;
    @Column(name = "company_id")
    private UUID companyId;
    @Enumerated(EnumType.STRING)
    @Column(name = "exam_type", nullable = false, length = 40)
    private ExamType examType;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private QueueStatus status;
    @Column(name = "arrived_at", nullable = false)
    private Instant arrivedAt;
    @Column(name = "called_at")
    private Instant calledAt;
    @Column(name = "started_at")
    private Instant startedAt;
    @Column(name = "finished_at")
    private Instant finishedAt;
    @Column(name = "current_exam_id")
    private UUID currentExamId;
    @Column(name = "public_token")
    private UUID publicToken;
    @Column(name = "intake_status", nullable = false, length = 20)
    private String intakeStatus;
    @Column(name = "attendance_job_title", length = 40)
    private String attendanceJobTitle;
    @Column(name = "pending_cnpj", length = 20)
    private String pendingCnpj;
    @Column(name = "pending_company_name", length = 80)
    private String pendingCompanyName;
    @Column(name = "missing_fields", length = 200)
    private String missingFields;

    protected QueueEntry() {}

    public QueueEntry(UUID id, UUID tenantId, UUID patientId, UUID companyId, ExamType examType, Instant arrivedAt) {
        this.id = id;
        this.tenantId = tenantId;
        this.patientId = patientId;
        this.companyId = companyId;
        this.examType = examType;
        this.status = QueueStatus.AGUARDANDO;
        this.arrivedAt = arrivedAt;
        this.publicToken = UUID.randomUUID();
        this.intakeStatus = "PENDENTE";
    }

    public void ensureToken() {
        if (publicToken == null) {
            publicToken = UUID.randomUUID();
        }
    }

    public void completeIntake(String jobTitle) {
        this.attendanceJobTitle = jobTitle;
        this.intakeStatus = "CONCLUIDO";
    }

    public void assignAttendance(UUID companyId, String jobTitle, boolean needsReview) {
        this.companyId = companyId;
        this.attendanceJobTitle = jobTitle;
        this.intakeStatus = needsReview ? "REVISAR" : "CONCLUIDO";
    }

    public void setPendingCompany(String cnpj, String name) {
        this.pendingCnpj = cnpj;
        this.pendingCompanyName = name;
    }

    public void flagReview() {
        this.intakeStatus = "REVISAR";
        this.missingFields = "";
    }

    public void flagReview(List<String> missing) {
        this.intakeStatus = "REVISAR";
        this.missingFields = String.join(", ", missing);
    }

    public void clearReview() {
        this.intakeStatus = "CONCLUIDO";
        this.missingFields = "";
    }

    public void changeExamType(ExamType examType) {
        this.examType = examType;
    }

    public boolean acceptsPublicIntake() {
        return status != QueueStatus.FINALIZADO && status != QueueStatus.CANCELADO;
    }

    public void call(Instant now) {
        this.status = QueueStatus.CHAMADO;
        this.calledAt = now;
    }

    public void start(Instant now) {
        this.status = QueueStatus.EM_ATENDIMENTO;
        this.startedAt = now;
    }

    public void cancel(Instant now) {
        this.status = QueueStatus.CANCELADO;
        this.finishedAt = now;
    }

    public void finish(Instant now) {
        this.status = QueueStatus.FINALIZADO;
        this.finishedAt = now;
    }

    public void pointTo(UUID examId) {
        this.currentExamId = examId;
    }

    public UUID getId() { return id; }
    public UUID getTenantId() { return tenantId; }
    public UUID getPublicToken() { return publicToken; }
    public String getIntakeStatus() { return intakeStatus; }
    public String getMissingFields() { return missingFields; }
    public String getAttendanceJobTitle() { return attendanceJobTitle; }
    public String getPendingCnpj() { return pendingCnpj; }
    public String getPendingCompanyName() { return pendingCompanyName; }
    public QueueStatus getStatus() { return status; }
    public UUID getPatientId() { return patientId; }
    public UUID getCompanyId() { return companyId; }
    public ExamType getExamType() { return examType; }
    public Instant getArrivedAt() { return arrivedAt; }
    public Instant getCalledAt() { return calledAt; }
    public Instant getStartedAt() { return startedAt; }
    public UUID getCurrentExamId() { return currentExamId; }
}
