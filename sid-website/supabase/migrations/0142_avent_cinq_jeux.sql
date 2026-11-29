-- =====================================================================
-- 0142 — Calendrier de l'avent : cinq nouveaux jeux (cases 12 à 16) et
-- livraison par la cheminée revue (visée par l'ombre, bonus au centre,
-- maisons illuminées, pénalité sur les toits). Rejouable.
-- =====================================================================
insert into public.avent_jeux (jeu, nom, consigne, min_secondes, score_max, score_par_seconde) values
  ('cheminees', 'Livraison par la cheminée', '60 secondes : lâche les cadeaux depuis le traîneau. L''ombre en pointillés montre où ils tombent. 50 points par cheminée, +10 par livraison d''affilée, +25 en plein centre, double sur les maisons illuminées. −30 dans une cheminée qui fume, −10 sur un toit.', 5, 25000, 350),
  ('couronne', 'La Couronne de l''avent', 'Lance des boules sur la couronne qui tourne, sans toucher celles déjà accrochées. 10 points par boule, 25 par sucre d''orge décroché, 50 × niveau par couronne terminée. Elle tourne de plus en plus vite et change de sens.', 3, 40000, 180),
  ('renne', 'Le Renne volant', 'Un coup de sabots pour remonter : passe entre les cheminées et les stalactites. 10 points par passage, 5 par étoile. Ça accélère et les passages se resserrent.', 2, 30000, 40),
  ('hotte', 'La Hotte du Père Noël', 'Attrape les cadeaux (10) et les étoiles (30) avec la hotte. Série ×2 dès 10 prises d''affilée, ×3 dès 25 ; un cadeau perdu casse la série. Le charbon coûte une vie (3 vies).', 3, 50000, 120),
  ('bonbons', 'Les Friandises de Noël', '90 secondes : échange deux friandises voisines pour en aligner 3 ou plus. 10 points par friandise, +20 par friandise au-delà de 3, multipliés par la cascade.', 5, 30000, 200),
  ('chorale', 'La Chorale des lutins', 'Un concert de 2 minutes : touche les notes sur la ligne dorée. Parfait 20, Bien 10, multipliés par la série (×2, ×3, ×4). Une note manquée coûte une vie (3 vies) ; 300 points par vie restante à la fin.', 3, 50000, 350)
on conflict (jeu) do update set nom = excluded.nom, consigne = excluded.consigne, min_secondes = excluded.min_secondes,
  score_max = excluded.score_max, score_par_seconde = excluded.score_par_seconde;

update public.avent_cases k set jeu = v.jeu, updated_at = now()
from (values (12, 'couronne'), (13, 'renne'), (14, 'hotte'), (15, 'bonbons'), (16, 'chorale')) as v(jour, jeu)
where k.jour = v.jour and k.jeu is null;

insert into public.devlog_entries (slug, site, title, body, tag, published_at) values
  ('lot-103-avent-cinq-jeux', 'central', 'Avent : cinq jeux de plus',
   'Les cases 12 à 16 ont leur jeu : la Couronne de l''avent, le Renne volant, la Hotte du Père Noël, les Friandises de Noël et la Chorale des lutins. La livraison par la cheminée montre maintenant où tombe le cadeau, récompense les livraisons en plein centre et double les points des maisons illuminées. Tous ces jeux se testent dans la salle d''entraînement.', 'nouveau', '2026-11-29 18:00+01')
on conflict (slug) do nothing;
