package br.com.programa.anamnese.exam;

import br.com.programa.anamnese.identity.UserAccountRepository;
import br.com.programa.anamnese.queue.QueueEntry;
import br.com.programa.anamnese.queue.QueueRepository;
import br.com.programa.anamnese.queue.QueueStatus;
import br.com.programa.anamnese.registry.Company;
import br.com.programa.anamnese.registry.CompanyRepository;
import br.com.programa.anamnese.registry.Patient;
import br.com.programa.anamnese.registry.PatientRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ExamService {

    private final QueueRepository queue;
    private final PatientRepository patients;
    private final CompanyRepository companies;
    private final MedicalExamRepository exams;
    private final UserAccountRepository users;
    private final ObjectMapper json;

    public ExamService(QueueRepository queue, PatientRepository patients, CompanyRepository companies, MedicalExamRepository exams, UserAccountRepository users, ObjectMapper json) {
        this.queue = queue;
        this.patients = patients;
        this.companies = companies;
        this.exams = exams;
        this.users = users;
        this.json = json;
    }

    public ExamView current(UUID tenantId, UUID queueId) {
        QueueEntry entry = queue.findByIdAndTenantId(queueId, tenantId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        Patient patient = patients.findByIdAndTenantId(entry.getPatientId(), tenantId).orElseThrow();
        Company company = entry.getCompanyId() == null ? null : companies.findById(entry.getCompanyId()).orElseThrow();
        MedicalExam exam = entry.getCurrentExamId() == null ? null : exams.findById(entry.getCurrentExamId()).orElse(null);
        Map<String, String> answers = exam == null ? Map.of() : read(exam.getAnswers());
        String name = exam == null ? patient.getFullName() : exam.getPatientName();
        LocalDate birth = exam == null ? patient.getBirthDate() : exam.getBirthDate();
        String job = exam != null ? exam.getJobTitle() : entry.getAttendanceJobTitle() != null ? entry.getAttendanceJobTitle() : patient.getJobTitle();
        String companyName = exam == null ? (company != null ? company.getName() : entry.getPendingCompanyName()) : exam.getCompanyName();
        return new ExamView(entry.getId(), patient.getId(), name, birth, patient.getSex(), exam == null ? patient.getCpf() : exam.getCpf(),
                patient.getRg(), patient.getAddress(), patient.getCity(), job, companyName, exam == null ? entry.getExamType().label() : exam.getExamType(),
                exam == null ? LocalDate.now() : exam.getExamDate(), answers, exam == null ? null : exam.getFit(), entry.getStatus().name(),
                exam == null ? (company == null ? null : company.getCnpj()) : exam.getCompanyCnpj(), exam == null ? null : exam.getDoctorName(), exam == null ? null : exam.getDoctorCrm());
    }

    @Transactional
    public ExamView save(UUID tenantId, UUID authorId, UUID queueId, Map<String, String> answers, String fit) {
        QueueEntry entry = queue.lockById(queueId, tenantId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (entry.getStatus() != QueueStatus.EM_ATENDIMENTO) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A ficha só pode ser gravada durante o atendimento");
        }
        String normalizedFit = fit == null || fit.isBlank() ? null : fit;
        if (normalizedFit != null && !normalizedFit.equals("APTO") && !normalizedFit.equals("INAPTO")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Resultado inválido");
        }
        Patient patient = patients.findByIdAndTenantId(entry.getPatientId(), tenantId).orElseThrow();
        Company company = entry.getCompanyId() == null ? null : companies.findById(entry.getCompanyId()).orElseThrow();
        var doctor = users.findById(authorId).orElseThrow();
        String jobTitle = entry.getAttendanceJobTitle() != null ? entry.getAttendanceJobTitle() : patient.getJobTitle();
        String companyName = company != null ? company.getName() : entry.getPendingCompanyName();
        List<String> missing = missingRegistration(patient, jobTitle, companyName);
        if (!missing.isEmpty()) {
            entry.flagReview();
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Faltam dados: " + String.join(", ", missing) + ". Confira o cadastro na recepção");
        }
        int version = exams.findTopByQueueEntryIdOrderByVersionNumberDesc(queueId).map(exam -> exam.getVersionNumber() + 1).orElse(1);
        MedicalExam saved = new MedicalExam(UUID.randomUUID(), tenantId, queueId, version, patient.getFullName(), patient.getBirthDate(),
                patient.getSex(), patient.getCpf(), patient.getRg(), patient.getAddress(), patient.getCity(), jobTitle, companyName,
                entry.getExamType().label(), LocalDate.now(), write(clean(answers)), normalizedFit, authorId, Instant.now());
        saved.snapshot(company == null ? entry.getPendingCnpj() : company.getCnpj(), doctor.getSignatureName() != null ? doctor.getSignatureName() : doctor.getFullName(), doctor.getCrm());
        exams.save(saved);
        entry.pointTo(saved.getId());
        return current(tenantId, queueId);
    }

    @Transactional
    public void finish(UUID tenantId, UUID queueId) {
        QueueEntry entry = queue.lockById(queueId, tenantId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (entry.getStatus() != QueueStatus.EM_ATENDIMENTO || entry.getCurrentExamId() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Grave a ficha antes de finalizar");
        }
        MedicalExam exam = exams.findById(entry.getCurrentExamId()).orElseThrow();
        if (exam.getFit() == null || !read(exam.getAnswers()).containsKey("asoConclusao")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Informe o resultado clínico e a conclusão do ASO");
        }
        entry.finish(Instant.now());
    }

    public List<DoneExam> finished(UUID tenantId, String patient, LocalDate date) {
        String name = patient == null ? "" : patient.trim().toLowerCase();
        return queue.findByTenantIdAndStatusInOrderByArrivedAt(tenantId, List.of(QueueStatus.FINALIZADO)).stream()
                .filter(entry -> entry.getCurrentExamId() != null)
                .map(entry -> {
                    MedicalExam exam = exams.findById(entry.getCurrentExamId()).orElseThrow();
                    return new DoneExam(entry.getId(), exam.getPatientName(), exam.getCompanyName(), exam.getJobTitle(), exam.getExamDate(), exam.getExamType(), exam.getFit());
                })
                .filter(item -> name.isEmpty() || item.patientName().toLowerCase().contains(name))
                .filter(item -> date == null || date.equals(item.examDate()))
                .sorted((left, right) -> right.examDate().compareTo(left.examDate()))
                .limit(10)
                .toList();
    }

    public List<HistoryItem> history(UUID tenantId, UUID patientId) {
        Patient patient = patients.findByIdAndTenantId(patientId, tenantId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return queue.findByTenantIdAndPatientIdOrderByArrivedAtDesc(tenantId, patientId).stream()
                .filter(entry -> entry.getCurrentExamId() != null)
                .map(entry -> {
                    MedicalExam exam = exams.findById(entry.getCurrentExamId()).orElseThrow();
                    return new HistoryItem(entry.getId(), exam.getExamDate(), exam.getExamType(), exam.getFit(), exam.getVersionNumber());
                })
                .toList();
    }

    private List<String> missingRegistration(Patient patient, String jobTitle, String companyName) {
        List<String> missing = new java.util.ArrayList<>();
        if (patient.getBirthDate() == null) missing.add("nascimento");
        if (blank(patient.getSex())) missing.add("sexo");
        if (blank(patient.getRg())) missing.add("RG");
        if (blank(patient.getAddress())) missing.add("endereço");
        if (blank(patient.getCity())) missing.add("cidade");
        if (blank(jobTitle)) missing.add("cargo");
        if (blank(companyName)) missing.add("empresa");
        return missing;
    }

    private static boolean blank(String value) {
        return value == null || value.isBlank();
    }

    private Map<String, String> clean(Map<String, String> answers) {
        Map<String, String> clean = new LinkedHashMap<>();
        if (answers == null) return clean;
        answers.forEach((key, value) -> {
            if (!ExamFields.KEYS.contains(key) && !key.startsWith("complementarData_") && !key.equals("complementarOutrasData")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Campo não reconhecido");
            }
            if (value != null && !value.isBlank()) clean.put(key, value.trim());
        });
        OccupationalRules.validate(clean);
        return clean;
    }

    private String write(Map<String, String> answers) {
        try {
            return json.writeValueAsString(answers);
        } catch (JsonProcessingException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
    }

    private Map<String, String> read(String answers) {
        try {
            return json.readValue(answers, new TypeReference<>() {});
        } catch (JsonProcessingException ex) {
            return Map.of();
        }
    }

    public record ExamView(UUID queueId, UUID patientId, String patientName, LocalDate birthDate, String sex, String cpf, String rg,
            String address, String city, String jobTitle, String companyName, String examType, LocalDate examDate,
            Map<String, String> answers, String fit, String status, String companyCnpj, String doctorName, String doctorCrm) {}

    public record HistoryItem(UUID queueId, LocalDate examDate, String examType, String fit, int version) {}
    public record DoneExam(UUID queueId, String patientName, String companyName, String jobTitle, LocalDate examDate, String examType, String fit) {}
}
