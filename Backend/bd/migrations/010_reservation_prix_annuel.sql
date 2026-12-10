set client_encoding = 'UTF8';

begin;

-- Règle à garder synchronisée avec Backend/src/utils/prixReservation.mjs : une année entamée compte comme une année entière.
update reservation r
   set prix = e.valeur_toponymique * greatest(1,
       extract(year from r.date_fin)::int - extract(year from r.date_debut)::int
       + case when (extract(month from r.date_fin), extract(day from r.date_fin))
                >= (extract(month from r.date_debut), extract(day from r.date_debut)) then 1 else 0 end)
  from emplacement e
 where e.id = r.emplacement_id;

commit;
