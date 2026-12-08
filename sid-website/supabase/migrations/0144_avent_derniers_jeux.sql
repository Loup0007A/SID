-- =====================================================================
-- 0144 — Calendrier de l'avent : les huit derniers jeux (cases 17 à 24).
-- Limites anti-triche calées sur des robots qui jouent mieux qu'un humain
-- (voir CHANGELOG_LOT107_AVENT_FIN.md). Rejouable.
-- =====================================================================
insert into public.avent_jeux (jeu, nom, consigne, min_secondes, score_max, score_par_seconde) values
  ('bulles', 'Les Boules du sapin', '3 minutes : vise et lance les boules. 3 de la même couleur ou plus se décrochent (10 points chacune) ; celles qui ne tiennent plus au sapin tombent (25 chacune, +100 si 5 ou plus). Sapin vidé : +1 000. Une rangée descend régulièrement, et aussi après plusieurs tirs ratés : une boule sous la ligne de neige, c''est fini.', 5, 40000, 160),
  ('farceurs', 'Les Lutins farceurs', '60 secondes : touche les lutins qui sortent des paquets (10 points), le lutin doré (50), le casqué en deux tapes (25). Jamais le Père Noël (−30). Série ×2 dès 5 lutins d''affilée, ×3 dès 15, ×4 dès 30 ; un lutin qui s''échappe ou une tape dans le vide casse la série.', 50, 12000, 200),
  ('ascension', 'L''Ascension du sapin', '3 minutes au plus : le lutin rebondit tout seul, garde le doigt du côté où il doit aller. 1 point par mètre, 25 par étoile, 50 par bonhomme de neige écrasé (le toucher autrement fait tomber). Nuage : un seul rebond ; glace : elle casse ; traîneau : il glisse ; ressort : saut géant.', 2, 9000, 45),
  ('fusion', 'La Fusion des cadeaux', '2 minutes 30 : glisse pour pousser toutes les pièces d''un côté. Deux pièces identiques fusionnent en la suivante, du flocon jusqu''à l''étoile ; chaque fusion rapporte la valeur de la nouvelle pièce (4, 8, 16…).', 5, 60000, 250),
  ('tranche', 'La Découpe des friandises', '2 minutes : tranche les friandises d''un glissement de doigt. 10 points chacune, 50 l''étoile dorée, +10 par friandise d''un même geste dès 3. Une friandise qui retombe sans être tranchée coûte une vie (3 vies) ; un pétard tranché aussi, et il emporte tout ce qui vole.', 3, 12000, 70),
  ('golf', 'Le Golf sur glace', '9 trous : tire le doigt en arrière, puis lâche. Trou en un 200, sous le par 150, par 100, +1 : 60, +2 : 30, au-delà 10 ; au 6e coup, la balle est ramassée (5). Congère : la balle freine ; sucre d''orge : elle rebondit ; trou dans la glace : un coup de pénalité.', 18, 1800, 90),
  ('defense', 'La Défense du village', 'Touche le ciel : le fort le plus proche y lance une boule de neige qui éclate et arrête le charbon. 25 points par charbon (davantage en réaction en chaîne), 50 les gros et les comètes, 100 par corbeau ; fin de vague : 100 par maison debout, 5 par boule restante. 10 vagues jusqu''à l''aube ; plus de maison, c''est perdu.', 3, 30000, 160),
  ('chargement', 'Le Chargement du traîneau', '3 minutes : fais glisser les paquets dans le traîneau. 1 point par case ; une rangée ou une colonne pleine part en livraison : 20 × (lignes)² d''un coup, multiplié par la série (×1,5, ×2… jusqu''à ×4). Traîneau vidé : +300. Si plus rien ne rentre, il part tel quel et l''horloge saute de 10 secondes.', 5, 25000, 120)
on conflict (jeu) do update set nom = excluded.nom, consigne = excluded.consigne, min_secondes = excluded.min_secondes,
  score_max = excluded.score_max, score_par_seconde = excluded.score_par_seconde;

update public.avent_cases k set jeu = v.jeu, updated_at = now()
from (values (17, 'bulles'), (18, 'farceurs'), (19, 'ascension'), (20, 'fusion'), (21, 'tranche'), (22, 'golf'), (23, 'defense'), (24, 'chargement')) as v(jour, jeu)
where k.jour = v.jour and k.jeu is null;

insert into public.devlog_entries (slug, site, title, body, tag, published_at) values
  ('lot-107-avent-derniers-jeux', 'central', 'Avent : les huit derniers jeux',
   'Les cases 17 à 24 ont leur jeu : les Boules du sapin, les Lutins farceurs, l''Ascension du sapin, la Fusion des cadeaux, la Découpe des friandises, le Golf sur glace, la Défense du village et le Chargement du traîneau. Tous se jouent au doigt sur téléphone et se testent dans la salle d''entraînement.', 'nouveau', '2026-12-08 22:00+01')
on conflict (slug) do nothing;
