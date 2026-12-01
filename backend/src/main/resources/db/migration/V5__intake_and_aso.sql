alter table queue_entry add column public_token uuid;
alter table queue_entry add column intake_status varchar(20) not null default 'PENDENTE';
alter table queue_entry add column attendance_job_title varchar(40);
create unique index queue_public_token_idx on queue_entry (public_token);

alter table medical_exam add column company_cnpj varchar(20);
alter table medical_exam add column doctor_name varchar(120);
alter table medical_exam add column doctor_crm varchar(30);

create table audit_event (
    id uuid primary key,
    tenant_id uuid,
    actor_id uuid,
    action varchar(40) not null,
    target_id uuid,
    created_at timestamp not null
);
