set client_encoding = 'UTF8';

begin;

alter table hopital add column if not exists actif boolean not null default true;

commit;
