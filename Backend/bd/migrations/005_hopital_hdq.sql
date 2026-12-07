set client_encoding = 'UTF8';

begin;

insert into hopital (acronyme, nom, adresse, ville, province, code_postal, latitude, longitude)
select 'HDQ', 'L''Hôtel-Dieu de Québec', '11 Côte du Palais', 'Québec', 'QC', 'G1R 2J6', 46.81529, -71.21085
where not exists ( select 1 from hopital where lower(acronyme) = 'hdq' );

commit;
