set client_encoding = 'UTF8';

begin;

alter table emplacement
   add column if not exists image_url varchar(255),
   add column if not exists image_public_id varchar(255);

commit;
