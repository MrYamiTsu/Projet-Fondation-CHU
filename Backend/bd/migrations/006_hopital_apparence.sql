set client_encoding = 'UTF8';

begin;

alter table hopital
   add column if not exists icone varchar(100),
   add column if not exists nom_court varchar(100),
   add column if not exists specialite varchar(255),
   add column if not exists quartier varchar(100);

update hopital
   set icone = coalesce(hopital.icone, apparence.icone),
       nom_court = coalesce(hopital.nom_court, apparence.nom_court),
       specialite = coalesce(hopital.specialite, apparence.specialite),
       quartier = coalesce(hopital.quartier, apparence.quartier)
  from ( values
   ( 'chul', 'fa-solid fa-child-reaching', 'CHUL', 'Pédiatrie & Mère-Enfant', 'Sainte-Foy' ),
   ( 'hdq', 'fa-solid fa-hospital', 'Hôtel-Dieu', 'Oncologie, Néphrologie & Soins spécialisés', 'Vieux-Québec' ),
   ( 'nch', 'fa-solid fa-hospital-user', 'HEJ / NCH', 'Traumatologie, Neurosciences & Recherche', 'Limoilou' ),
   ( 'hsfa', 'fa-solid fa-baby', 'Saint-François', 'Obstétrique & Santé vasculaire', 'La Cité-Limoilou' ),
   ( 'hss', 'fa-solid fa-eye', 'Saint-Sacrement', 'Ophtalmologie & Santé du sein', 'Montcalm' )
  ) as apparence ( acronyme, icone, nom_court, specialite, quartier )
 where lower(hopital.acronyme) = apparence.acronyme;

commit;
