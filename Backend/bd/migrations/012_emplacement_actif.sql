set client_encoding = 'UTF8';

begin;

alter table emplacement add column if not exists actif boolean not null default true;

commit;
