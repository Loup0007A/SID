-- =====================================================================
-- 0141 — Calendrier de l'avent : Carillon plus dur. Nouvelle mélodie à
-- chaque manche, plus longue (3 notes puis +1), plus rapide, et un carré
-- de plus par manche (4 au départ, 20 au plus). Une seule fausse note
-- permise. Consigne et contrôle des scores. Rejouable.
-- =====================================================================
insert into public.avent_jeux (jeu, nom, consigne, min_secondes, score_max, score_par_seconde) values
  ('carillon', 'Le Carillon', 'Des carrés jouent une mélodie : rejoue-la dans l''ordre. À chaque manche, la mélodie change, s''allonge d''une note et accélère, et un carré s''ajoute (jusqu''à 20). 25 points par note d''une mélodie réussie. Une seule fausse note permise.', 3, 50000, 60)
on conflict (jeu) do update set nom = excluded.nom, consigne = excluded.consigne, min_secondes = excluded.min_secondes,
  score_max = excluded.score_max, score_par_seconde = excluded.score_par_seconde;
