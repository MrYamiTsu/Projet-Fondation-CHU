set client_encoding = 'UTF8';

begin;

alter table reservation
   add column if not exists prix integer;

-- Règle à garder synchronisée avec Backend/src/utils/prixReservation.mjs et Frontend/api/_prixReservation.js.
update reservation r
   set prix = round(e.valeur_toponymique * ((r.date_fin::date - r.date_debut::date) + 1) / 365.0)
  from emplacement e
 where e.id = r.emplacement_id
   and r.prix is null;

commit;
