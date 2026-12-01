package br.com.programa.anamnese.intake;

import br.com.programa.anamnese.queue.ExamType;
import br.com.programa.anamnese.queue.QueueEntry;
import br.com.programa.anamnese.queue.QueueRepository;
import br.com.programa.anamnese.registry.Company;
import br.com.programa.anamnese.registry.CompanyRepository;
import br.com.programa.anamnese.registry.Patient;
import br.com.programa.anamnese.registry.PatientRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class IntakeService {
    private final QueueRepository queue;
    private final PatientRepository patients;
    private final CompanyRepository companies;
    private final AuditRepository audit;

    public IntakeService(QueueRepository queue, PatientRepository patients, CompanyRepository companies, AuditRepository audit) {
        this.queue = queue;
        this.patients = patients;
        this.companies = companies;
        this.audit = audit;
    }

    public PublicForm open(UUID token) {
        QueueEntry entry = entry(token);
        Company company = companies.findById(entry.getCompanyId()).orElseThrow();
        return new PublicForm(company.getName(), company.getCnpj(), entry.getExamType().label(), LocalDate.now(), entry.getIntakeStatus());
    }

    public PersonalData lookup(UUID token, String cpf) {
        QueueEntry entry = entry(token);
        Patient patient = patients.findByIdAndTenantId(entry.getPatientId(), entry.getTenantId()).orElseThrow();
        if (!patient.getCpf().equals(digits(cpf))) {
            return new PersonalData(false, "", null);
        }
        return new PersonalData(true, patient.getFullName(), patient.getBirthDate());
    }

    @Transactional
    public void submitPublic(UUID token, IntakeRequest request) {
        QueueEntry entry = entry(token);
        Patient patient = patients.findByIdAndTenantId(entry.getPatientId(), entry.getTenantId()).orElseThrow();
        if (!patient.getCpf().equals(digits(request.cpf()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "CPF não confere com este atendimento");
        }
        apply(entry, patient, request, null);
    }

    public Review review(UUID tenantId, UUID queueId) {
        QueueEntry entry = queue.findByIdAndTenantId(queueId, tenantId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        Patient patient = patients.findByIdAndTenantId(entry.getPatientId(), tenantId).orElseThrow();
        Company company = entry.getCompanyId() == null ? null : companies.findByIdAndTenantId(entry.getCompanyId(), tenantId).orElse(null);
        String cnpj = entry.getPendingCnpj() != null ? entry.getPendingCnpj() : company == null ? null : company.getCnpj();
        String companyName = entry.getPendingCompanyName() != null ? entry.getPendingCompanyName() : company == null ? "" : company.getName();
        return new Review(patient.getFullName(), patient.getBirthDate(), patient.getSex(), patient.getPhone(), patient.getRg(),
                patient.getAddress(), patient.getCity(),
                company == null ? null : company.getId(), cnpj, companyName,
                company == null ? "" : company.getAddress(), company == null ? "" : company.getPhone(), company == null ? "" : company.getPostalCode(),
                entry.getAttendanceJobTitle(), entry.getExamType().name());
    }

    @Transactional
    public void correct(UUID tenantId, UUID actorId, UUID queueId, Review request) {
        QueueEntry entry = queue.lockById(queueId, tenantId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!entry.acceptsPublicIntake()) {
            throw new ResponseStatusException(HttpStatus.GONE, "Atendimento encerrado");
        }
        if (request.name() == null || request.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe o nome");
        }
        ExamType examType;
        try {
            examType = ExamType.valueOf(request.examType());
        } catch (RuntimeException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de exame inválido");
        }
        Patient patient = patients.findByIdAndTenantId(entry.getPatientId(), tenantId).orElseThrow();
        patient.confirmPersonal(request.name(), request.birthDate());
        patient.confirmContact(request.sex(), request.phone());
        patient.confirmExamData(request.rg(), request.patientAddress(), request.patientCity(), request.jobTitle());
        Company company = saveCompany(tenantId, entry.getCompanyId(), request);
        entry.changeExamType(examType);
        boolean missing = request.birthDate() == null || request.jobTitle() == null || request.jobTitle().isBlank() || company == null;
        entry.assignAttendance(company == null ? null : company.getId(), request.jobTitle() == null ? null : request.jobTitle().trim(), missing);
        entry.setPendingCompany(null, null);
        audit.save(new AuditEvent(tenantId, actorId, "REVISAO", entry.getId(), Instant.now()));
    }

    private Company saveCompany(UUID tenantId, UUID currentId, Review request) {
        String cnpj = digits(request.cnpj());
        String name = request.companyName() == null ? "" : request.companyName().trim();
        boolean informed = cnpj.length() == 14 || !name.isBlank() || request.companyId() != null;
        if (!informed) {
            return null;
        }
        if (name.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe o nome da empresa para concluir o cadastro");
        }
        Company sameCnpj = cnpj.length() == 14 ? companies.findByTenantIdAndCnpj(tenantId, cnpj).orElse(null) : null;
        Company company = sameCnpj;
        if (company == null && currentId != null) {
            company = companies.findByIdAndTenantId(currentId, tenantId).orElse(null);
        }
        if (company == null && request.companyId() != null) {
            company = companies.findByIdAndTenantId(request.companyId(), tenantId).orElse(null);
        }
        String address = request.address() == null ? "" : request.address().trim();
        String phone = digits(request.companyPhone());
        String postal = digits(request.postalCode());
        if (company == null) {
            return companies.save(new Company(UUID.randomUUID(), tenantId, cnpj.length() == 14 ? cnpj : null, name, address, phone, postal, Instant.now()));
        }
        company.update(cnpj.length() == 14 ? cnpj : company.getCnpj(), name, address, phone, postal);
        return company;
    }

    @Transactional
    public void submitStaff(UUID tenantId, UUID actorId, UUID queueId, IntakeRequest request) {
        QueueEntry entry = queue.lockById(queueId, tenantId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!entry.acceptsPublicIntake()) {
            throw new ResponseStatusException(HttpStatus.GONE, "Atendimento encerrado");
        }
        Patient patient = patients.findByIdAndTenantId(entry.getPatientId(), tenantId).orElseThrow();
        apply(entry, patient, request, actorId);
    }

    private void apply(QueueEntry entry, Patient patient, IntakeRequest request, UUID actorId) {
        if (request.name() == null || request.name().isBlank() || request.jobTitle() == null || request.jobTitle().isBlank() || request.birthDate() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Preencha nome, nascimento e cargo");
        }
        patient.confirmPersonal(request.name().trim(), request.birthDate());
        entry.completeIntake(request.jobTitle().trim());
        audit.save(new AuditEvent(entry.getTenantId(), actorId, "INTAKE", entry.getId(), Instant.now()));
    }

    private QueueEntry entry(UUID token) {
        QueueEntry entry = queue.findByPublicToken(token).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (!entry.acceptsPublicIntake()) {
            throw new ResponseStatusException(HttpStatus.GONE, "Link inválido");
        }
        return entry;
    }

    static String digits(String value) {
        return value == null ? "" : value.replaceAll("\\D", "");
    }

    public record PublicForm(String companyName, String companyCnpj, String examType, LocalDate examDate, String intakeStatus) {}
    public record PersonalData(boolean matched, String name, LocalDate birthDate) {}
    public record IntakeRequest(String cpf, String name, LocalDate birthDate, String jobTitle) {}
    public record Review(String name, LocalDate birthDate, String sex, String phone, String rg, String patientAddress, String patientCity,
            UUID companyId, String cnpj, String companyName, String address, String companyPhone, String postalCode, String jobTitle, String examType) {}
}
