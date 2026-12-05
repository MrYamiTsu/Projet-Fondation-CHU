set client_encoding = 'UTF8';

begin;

alter table hopital
   add column if not exists adresse varchar(255),
   add column if not exists latitude double precision,
   add column if not exists longitude double precision;

-- PostgreSQL 16 n'offre pas « add constraint if not exists ».
do $$
begin
   if not exists ( select 1 from pg_constraint
                    where conrelid = 'hopital'::regclass
                      and conname = 'check_hopital_latitude' ) then
      alter table hopital
         add constraint check_hopital_latitude check ( latitude between -90 and 90 );
   end if;
   if not exists ( select 1 from pg_constraint
                    where conrelid = 'hopital'::regclass
                      and conname = 'check_hopital_longitude' ) then
      alter table hopital
         add constraint check_hopital_longitude check ( longitude between -180 and 180 );
   end if;
   if not exists ( select 1 from pg_constraint
                    where conrelid = 'hopital'::regclass
                      and conname = 'check_hopital_coordonnees' ) then
      alter table hopital
         add constraint check_hopital_coordonnees
            check ( ( latitude is null ) = ( longitude is null ) );
   end if;
end
$$;

update hopital h
   set adresse = v.adresse,
       latitude = v.latitude,
       longitude = v.longitude
  from ( values
   ( 'CHUL', '2705 Boulevard Laurier, Québec', 46.7725, -71.2785 ),
   ( 'NCH', '1825 Boulevard Henri-Bourassa, Québec', 46.837, -71.229 ),
   ( 'HSFA', '10 Rue de l''Espinay, Québec', 46.8322, -71.2372 ),
   ( 'HSS', '1050 Chemin Sainte-Foy, Québec', 46.7972, -71.2547 )
) as v ( acronyme, adresse, latitude, longitude )
 where h.acronyme = v.acronyme
   and h.adresse is null
   and h.latitude is null
   and h.longitude is null;

commit;
