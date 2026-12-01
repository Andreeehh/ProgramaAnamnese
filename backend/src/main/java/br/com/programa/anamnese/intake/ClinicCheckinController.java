package br.com.programa.anamnese.intake;

import br.com.programa.anamnese.identity.Tenant;
import br.com.programa.anamnese.identity.TenantRepository;
import br.com.programa.anamnese.identity.UserRole;
import br.com.programa.anamnese.security.CurrentActor;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class ClinicCheckinController {

    private final CurrentActor actor;
    private final TenantRepository tenants;
    private final ClinicCheckinService checkin;

    public ClinicCheckinController(CurrentActor actor, TenantRepository tenants, ClinicCheckinService checkin) {
        this.actor = actor;
        this.tenants = tenants;
        this.checkin = checkin;
    }

    @GetMapping("/api/clinic/checkin")
    @Transactional
    public CheckinLink link(@RequestHeader(value = CurrentActor.TENANT_HEADER, required = false) String tenant) {
        UserRole role = actor.user().getRole();
        if (role != UserRole.SECRETARIA && role != UserRole.MEDICO) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        Tenant clinic = tenants.findById(actor.tenantId(tenant)).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return new CheckinLink(clinic.ensurePublicToken(), clinic.getName());
    }

    @PostMapping("/api/public/clinic/{token}/cpf")
    public ClinicCheckinService.Lookup lookup(@PathVariable UUID token, @RequestBody CpfRequest request) {
        return checkin.lookup(token, request.cpf());
    }

    @GetMapping("/api/public/clinic/{token}/companies")
    public List<ClinicCheckinService.CompanyHint> companies(
            @PathVariable UUID token,
            @RequestParam(required = false) String cnpj,
            @RequestParam(required = false) String name) {
        return checkin.companies(token, cnpj, name);
    }

    @PostMapping("/api/public/clinic/{token}")
    public Registered register(@PathVariable UUID token, @RequestBody ClinicCheckinService.Registration request) {
        checkin.register(token, request);
        return new Registered("Chegada registrada. Aguarde ser chamado na recepção.");
    }

    public record CheckinLink(UUID token, String clinicName) {}

    public record CpfRequest(String cpf) {}

    public record Registered(String message) {}
}
