package br.com.programa.anamnese.intake;

import br.com.programa.anamnese.identity.Tenant;
import br.com.programa.anamnese.identity.TenantRepository;
import br.com.programa.anamnese.queue.ExamType;
import br.com.programa.anamnese.queue.QueueEntry;
import br.com.programa.anamnese.queue.QueueRepository;
import br.com.programa.anamnese.queue.QueueService;
import br.com.programa.anamnese.registry.Company;
import br.com.programa.anamnese.registry.CompanyRepository;
import br.com.programa.anamnese.registry.Patient;
import br.com.programa.anamnese.registry.PatientRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ClinicCheckinService {

    private final TenantRepository tenants;
    private final PatientRepository patients;
    private final CompanyRepository companies;
    private final QueueRepository entries;
    private final QueueService queue;

    public ClinicCheckinService(TenantRepository tenants, PatientRepository patients, CompanyRepository companies, QueueRepository entries, QueueService queue) {
        this.tenants = tenants;
        this.patients = patients;
        this.companies = companies;
        this.entries = entries;
        this.queue = queue;
    }

    public Tenant clinic(UUID token) {
        return tenants.findByPublicToken(token).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    public Lookup lookup(UUID token, String cpf) {
        Tenant clinic = clinic(token);
        String digits = digits(cpf);
        if (digits.length() != 11) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um CPF válido");
        }
        return patients.findByTenantIdAndCpf(clinic.getId(), digits)
                .map(patient -> new Lookup(true, patient.getFullName(), digits, patient.getBirthDate(), patient.getSex(), patient.getPhone()))
                .orElseGet(() -> new Lookup(false, "", digits, null, "", ""));
    }

    public List<CompanyHint> companies(UUID token, String cnpj, String name) {
        Tenant clinic = clinic(token);
        String digits = digits(cnpj);
        if (digits.length() == 14) {
            return companies.findByTenantIdAndCnpj(clinic.getId(), digits).stream().map(CompanyHint::from).toList();
        }
        if (name == null || name.trim().length() < 2) {
            return List.of();
        }
        return companies.findTop8ByTenantIdAndNameContainingIgnoreCaseOrderByName(clinic.getId(), name.trim()).stream().map(CompanyHint::from).toList();
    }

    @Transactional
    public void register(UUID token, Registration request) {
        Tenant clinic = clinic(token);
        String cpf = digits(request.cpf());
        if (cpf.length() != 11) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um CPF válido");
        }
        ExamType examType = parseExam(request.examType());
        String name = request.name() == null ? "" : request.name().trim();
        Patient patient = patients.findByTenantIdAndCpf(clinic.getId(), cpf).orElse(null);
        if (patient == null) {
            if (name.isBlank()) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe o nome");
            }
            patient = patients.save(new Patient(UUID.randomUUID(), clinic.getId(), null, name, request.birthDate(), empty(request.sex()), null, null, cpf, null, null, null, empty(request.jobTitle()), null, null, null, empty(request.phone()), null, Instant.now()));
        } else {
            patient.confirmPersonal(name, request.birthDate());
            patient.confirmContact(request.sex(), request.phone());
        }
        Company company = matchCompany(clinic.getId(), request);
        QueueEntry entry = entries.findFirstByTenantIdAndPatientIdAndStatusIn(clinic.getId(), patient.getId(), List.of(br.com.programa.anamnese.queue.QueueStatus.AGUARDANDO, br.com.programa.anamnese.queue.QueueStatus.CHAMADO, br.com.programa.anamnese.queue.QueueStatus.EM_ATENDIMENTO)).orElse(null);
        if (entry == null) {
            entry = queue.arrive(clinic.getId(), patient.getId(), examType);
        }
        entry.changeExamType(examType);
        boolean review = patient.profileIncomplete() || blank(request.jobTitle()) || company == null;
        entry.assignAttendance(company == null ? null : company.getId(), empty(request.jobTitle()), review);
        entry.setPendingCompany(digits(request.cnpj()).length() == 14 ? digits(request.cnpj()) : null, empty(request.companyName()));
        entries.save(entry);
    }

    private Company matchCompany(UUID tenantId, Registration request) {
        String cnpj = digits(request.cnpj());
        if (cnpj.length() == 14) {
            return companies.findByTenantIdAndCnpj(tenantId, cnpj).orElse(null);
        }
        if (request.companyId() == null) {
            return null;
        }
        return companies.findByIdAndTenantId(request.companyId(), tenantId).orElse(null);
    }

    private static ExamType parseExam(String value) {
        try {
            return ExamType.valueOf(value);
        } catch (RuntimeException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de exame inválido");
        }
    }

    private static String digits(String value) {
        return value == null ? "" : value.replaceAll("\\D", "");
    }

    private static String empty(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private static String first(String preferred, String current) {
        return empty(preferred) != null ? preferred.trim() : current;
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    public record Lookup(boolean found, String name, String cpf, LocalDate birthDate, String sex, String phone) {}

    public record CompanyHint(UUID id, String cnpj, String name, boolean lockedName) {
        static CompanyHint from(Company company) {
            return new CompanyHint(company.getId(), company.getCnpj(), company.getName(), company.getCnpj() != null && !company.getCnpj().isBlank());
        }
    }

    public record Registration(String cpf, String name, LocalDate birthDate, String sex, String phone, UUID companyId, String cnpj, String companyName, String jobTitle, String examType) {}
}
