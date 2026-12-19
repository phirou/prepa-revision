Spec MVP — App de révision prépa (v2 · 18 déc 2026) 0. À quoi sert ce document

La base unique du produit : ce qu'on construit, pour qui, et ce qu'on ne construit pas. Tous les prompts Claude Code s'appuient dessus (spec-driven development). On le copiera dans le repo en PRODUCT.md à la tranche 0. Révisable à chaque tranche finie.

1. Requirement gathering (le « quoi »)

Problème. Un étudiant de prépa a des temps morts (métro, trajets, ~7 min) mais pas d'outil pour réviser activement sans préparation.

Utilisateur cible. Lancement : étudiant MPSI, Maths. L'architecture est pensée pour monter vers lycée puis collège sans réécriture (filière / matière / chapitre), mais on n'élargit qu'après que la boucle marche.

Le job à faire. « J'ai quelques minutes, fais-moi réviser utilement tout de suite, sans choisir quoi, et sans me tromper sur le contenu. »

La promesse. Contenu de confiance (conforme au programme, relu) · sessions courtes · une main · hors-ligne au besoin.

Contraintes non négociables.

Pas de contenu publié sans contrôle. L'IA aide (brouillon, tri), l'humain valide.
Une main, reprise instantanée.
On ne collecte que les données utiles au produit (élèves souvent mineurs → RGPD, confiance). 2. Le MVP, précisément

Dans le périmètre.

Lancer une session en 1 tap depuis l'accueil.
Session = QCM + question de cours courte, une à la fois.
Répondre d'une main → feedback juste/faux + explication courte.
Répétition espacée (Leitner) : les ratées reviennent vite, les maîtrisées s'espacent.
Comptes : essai sans compte d'abord ; compte optionnel (pour garder la progression).
Progression par matière / chapitre.
Hors-ligne : en ligne par défaut ; case « Télécharger ce chapitre » pour l'utiliser sans réseau ; synchro au retour.
Signaler une erreur sur chaque question → file de modération.
Contenu : MPSI Maths, 1–2 chapitres, ~150–250 questions validées.
Diffusion : appli web (PWA) d'abord — un lien à envoyer aux amis.

Hors périmètre (pas maintenant). Assistant IA · mode oral (répondre à voix haute, l'assistant répond — c'est le futur atout, mais il exige l'IA : v2) · flashcards · fiches · multi-filière · social / classements · paywall. (Archi prête pour le freemium ; non branché.)

Parcours principal. Ouvre → « Réviser » → question → réponds → correction → suivante → fin de session (résumé) → l'appli programme les prochaines révisions.

3. Écrans
   Accueil : gros bouton « Réviser » + ce qui est à revoir aujourd'hui. Marche sans compte.
   Session : une question, réponses tapables, barre de progression.
   Correction : juste/faux, bonne réponse, explication courte, bouton « Signaler ».
   Fin de session : résumé (X vues, Y à revoir) + invite à créer un compte pour sauvegarder.
   Progression : maîtrise par chapitre + case « Télécharger ce chapitre ».
   Compte : création / connexion (optionnel).
   (Admin léger) Validation : un prof ouvre un lien, voit les « à valider », approuve / refuse, signe avec son prénom.
4. Modèle de données (tables)
   chapters — id, filiere, matiere, slug (mpsi.maths.…), nom, ordre
   questions — id, chapter_id, type (qcm | cours), enonce, explication, difficulte (1–5), statut (a_valider | valide | signale), source, zone (verte), attribution, template_id?, created_by, validated_by, validated_at
   choices — id, question_id, texte, correct (bool), error_type?
   users — id, email, filiere, created_at (créés seulement si l'utilisateur ouvre un compte)
   reviews — id, user_id (ou id d'appareil anonyme), question_id, box (Leitner), due_at, last_result, seen_count
   reports — id, user_id, question_id, type, description, statut, created_at

On ne garde que l'utile. Avant compte, la progression vit en local sur l'appareil ; à la création du compte, elle se rattache à l'utilisateur.

5. Règles (business rules)
   Répétition espacée (Leitner, 5 boîtes). Bonne réponse → monte d'une boîte ; mauvaise → retombe en boîte 1. Intervalles indicatifs : 1 = aujourd'hui, 2 = +2 j, 3 = +4 j, 4 = +8 j, 5 = +16 j (à régler au test).
   « Maîtrisé » = boîte 4–5.
   Longueur de session ≈ 10 questions ou ~5 min (à régler au test).
   Priorité : les « dues » d'abord, puis les nouvelles.
   Hors-ligne : un chapitre « téléchargé » marche sans réseau ; réponses et signalements se synchronisent au retour.
   Publication : l'appli ne sert que des questions « validé ».
6. Pipeline de contenu & validation (la vraie course de fond)
   Rédaction : toi + amis forts dans la matière, ou import depuis la zone verte du Dataset Engine.
   Pré-contrôle automatique (aide, pas juge) : maths à réponse calculable → vérif déterministe (SymPy) de la bonne réponse et des distracteurs. Une IA peut signaler les risques et donner un score. Elle ne valide jamais.
   Validation humaine (le verrou) : un prof (ou un étudiant confirmé en renfort) ouvre un lien, voit les « à valider », approuve / refuse, signe avec son prénom → « validé ».
   Gros volume (contenu facile) : vérif auto + échantillon humain signé. Jamais d'IA seule, même au collège.
   Signalements utilisateurs → file → correction (nouvelle version) ou retrait, et remontée au Dataset Engine si la question en vient.

Validateurs pressentis : un ou deux profs + étudiants confirmés en renfort.

7. Tests, build & environnements

Tests automatiques. Claude Code écrit et lance, à chaque push (CI GitHub Actions) : unitaires (algo de répétition, progression), intégration (comptes, synchro), bout en bout (la boucle). Ça vérifie le code — pas l'UX (→ toi + testeurs) ni le contenu (→ les profs).

Mode de build. Mélange : toi au clavier sur chaque tranche, agents seulement sur des jobs isolés et bornés (lot de tests, revue de sécurité de ton code, dégrossir du contenu). Pas de hiérarchie d'agents (PM → PO → Scrum) pour l'instant.

Branches. main = toujours vert (prod) · branches de fonctionnalité courtes → PR → CI → fusion · deux déploiements web : « aperçu » (tester) et « prod » (les amis).

8. Distribution (sans payer les stores)
   Web (PWA) d'abord : Expo exporte en web, déployé sur un hébergeur gratuit. Lien ouvrable sur iPhone, Android, PC ; « ajouter à l'écran d'accueil » → effet appli. Canal de beta.
   Android plus tard : build APK (EAS) ou Google Play (~25 $, une fois) au lancement.
   iOS : pas de distribution gratuite vers d'autres iPhones (TestFlight exige Apple Developer, ~99 $/an). Les amis iPhone utilisent la PWA.
   Comptes développeur : pas Apple maintenant ; Google Play à ~2–3 semaines d'une sortie Android.
9. Stack

Expo (React Native + TypeScript), cible web PWA d'abord puis natif · Supabase (comptes, Postgres, synchro) · stockage local (progression anonyme + chapitres téléchargés) · GitHub + CI.

10. Décisions (verrouillées le 18 déc)
    Public du lancement : prépa (MPSI Maths) d'abord, archi prête pour lycée/collège.
    Formats MVP : QCM + question de cours. Mode oral = v2.
    Comptes : essai sans compte, compte optionnel.
    Backend : Supabase.
    Hors-ligne : en ligne + téléchargement par chapitre.
    Validation : vérif auto + échantillon humain signé, jamais d'IA seule.
    Build : toi au clavier + agents sur jobs isolés.

Encore ouvert : nom de l'appli · choix du 1er chapitre MPSI Maths · hébergeur web.
