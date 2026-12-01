alter table tenant add column public_token uuid;
create unique index tenant_public_token_idx on tenant (public_token);
