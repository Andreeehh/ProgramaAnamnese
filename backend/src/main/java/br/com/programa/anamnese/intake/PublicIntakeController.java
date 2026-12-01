package br.com.programa.anamnese.intake;

import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/public/intake")
public class PublicIntakeController {
    private final IntakeService intake;

    public PublicIntakeController(IntakeService intake) {
        this.intake = intake;
    }

    @GetMapping("/{token}")
    public IntakeService.PublicForm open(@PathVariable UUID token) {
        return intake.open(token);
    }

    @PostMapping("/{token}/cpf")
    public IntakeService.PersonalData lookup(@PathVariable UUID token, @RequestBody CpfRequest request) {
        return intake.lookup(token, request.cpf());
    }

    @PostMapping("/{token}")
    public void submit(@PathVariable UUID token, @RequestBody IntakeService.IntakeRequest request) {
        intake.submitPublic(token, request);
    }

    public record CpfRequest(String cpf) {}
}
