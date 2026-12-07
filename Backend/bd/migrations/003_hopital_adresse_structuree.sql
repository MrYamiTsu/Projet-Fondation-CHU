set client_encoding = 'UTF8';

begin;

alter table hopital
   add column if not exists ville varchar(100),
   add column if not exists province char(2),
   add column if not exists code_postal varchar(7);

-- PostgreSQL 16 n'offre pas « add constraint if not exists ».
-- Codes et format à garder synchronisés avec creation_bd.sql et les validations du backend et du frontend.
do $$
begin
   if not exists ( select 1 from pg_constraint
                    where conrelid = 'hopital'::regclass
                      and conname = 'check_hopital_province' ) then
      alter table hopital
         add constraint check_hopital_province
            check ( province in ( 'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT' ) );
   end if;
   if not exists ( select 1 from pg_constraint
                    where conrelid = 'hopital'::regclass
                      and conname = 'check_hopital_code_postal' ) then
      alter table hopital
         add constraint check_hopital_code_postal
            check ( code_postal ~ '^[A-Z][0-9][A-Z] [0-9][A-Z][0-9]$' );
   end if;
end
$$;

-- Seules les adresses « numéro et rue, Québec » (une seule virgule) sont découpées ; les autres restent à compléter.
update hopital
   set adresse = regexp_replace(adresse, ', Québec$', ''),
       ville = 'Québec',
       province = coalesce(province, 'QC')
 where ville is null
   and adresse ~ '^[^,]+, Québec$';

-- Position et code postal d'Adresses Québec, seulement si les valeurs approximatives d'origine n'ont pas été modifiées.
update hopital h
   set latitude = v.latitude,
       longitude = v.longitude,
       code_postal = v.code_postal
  from ( values
   ( 'CHUL', 46.7725, -71.2785, 46.76788, -71.28234, 'G1V 4G2' ),
   ( 'NCH', 46.837, -71.229, 46.83613, -71.22704, 'G1J 0H4' ),
   ( 'HSFA', 46.8322, -71.2372, 46.82751, -71.23669, 'G1L 3L5' ),
   ( 'HSS', 46.7972, -71.2547, 46.79902, -71.24657, 'G1S 4L8' )
) as v ( acronyme, ancienne_latitude, ancienne_longitude, latitude, longitude, code_postal )
 where h.acronyme = v.acronyme
   and h.latitude = v.ancienne_latitude
   and h.longitude = v.ancienne_longitude
   and h.code_postal is null;

commit;
