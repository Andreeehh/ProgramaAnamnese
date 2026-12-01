package br.com.programa.anamnese.exam;

import java.time.LocalDate;
import java.util.Arrays;
import java.util.Map;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public final class OccupationalRules {
    public static final Set<String> RISKS = Set.of(
            "calor", "umidade", "frio", "radiacao", "ruido", "gases", "solventes", "poeiras", "limpeza", "tintas",
            "microorganismos", "peso", "esforco", "repetitivos", "postura", "sentado", "empe");
    public static final Set<String> EXAMS = Set.of(
            "avaliacao", "audiometria", "espirometria", "ecg", "hemograma", "chagas", "glicemia", "rx", "acuidade",
            "coproparasitologico", "coprocultura", "vdrl");

    private OccupationalRules() {}

    public static void validate(Map<String, String> answers) {
        boolean none = "sim".equals(answers.get("ausenciaRiscos"));
        String risks = answers.getOrDefault("riscos", "");
        boolean anyRisk = !risks.isBlank() || answers.containsKey("riscoOutros");
        if (none && anyRisk) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ausência de riscos não pode ser combinada com riscos");
        }
        if (!risks.isBlank()) {
            for (String risk : risks.split(",")) {
                if (!RISKS.contains(risk)) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Risco não reconhecido");
                }
            }
        }
        String selected = answers.getOrDefault("complementares", "");
        if (!selected.isBlank()) {
            for (String exam : selected.split(",")) {
                if (!EXAMS.contains(exam)) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Exame complementar não reconhecido");
                }
                parseDate(answers.get("complementarData_" + exam), "Informe a data do exame complementar");
            }
        }
        answers.keySet().stream().filter(key -> key.startsWith("complementarData_")).forEach(key -> {
            String exam = key.substring("complementarData_".length());
            if (!Arrays.asList(selected.split(",")).contains(exam)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Data sem exame complementar selecionado");
            }
        });
        if (answers.containsKey("complementarOutras")) {
            parseDate(answers.get("complementarOutrasData"), "Informe a data de outras exames");
        }
        String conclusion = answers.get("asoConclusao");
        if (conclusion != null && !Set.of("APTO", "APTO_RESTRICOES", "INAPTO").contains(conclusion)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Conclusão do ASO inválida");
        }
        if ("APTO_RESTRICOES".equals(conclusion) && !answers.containsKey("restricoes")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe as restrições");
        }
    }

    private static void parseDate(String value, String message) {
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
        try {
            LocalDate.parse(value);
        } catch (RuntimeException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }
}
