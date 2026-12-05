set client_encoding = 'UTF8';

begin;

do $$
declare
   doublons text;
begin
   select string_agg(acronyme_normalise, ', ')
     into doublons
     from ( select lower(acronyme) as acronyme_normalise
              from hopital
             where acronyme is not null
             group by lower(acronyme)
            having count(*) > 1 ) as d;

   if doublons is not null then
      raise exception 'Acronymes d''hôpital en double (casse ignorée) : %. Corrigez-les avant d''appliquer cette migration.', doublons;
   end if;
end
$$;

create unique index if not exists hopital_acronyme_unique_lower on
   hopital ( lower(acronyme) );

commit;
