---
title: "Exemple : module d’un nombre complexe"
# Un de : dev-mpsi-maths-ensembles, dev-mpsi-maths-sommes, dev-mpsi-maths-complexes, dev-mpsi-maths-limites, dev-mpsi-maths-derivation
chapter: mpsi.maths.nombres-complexes
summary: "Fiche d’exemple pour tester le format : définition et trois propriétés du module."
source: "Écrit par Léo"
licence: own
author: "Léo"
verified: false
verified_by: ""
verified_at: ""
---

Cette fiche sert d’exemple de format. Elle n’a pas encore été relue.

## Définition

Pour $z = a + ib$ avec $a, b \in \mathbb{R}$, le **module** de $z$ est le réel positif

$$|z| = \sqrt{a^2 + b^2} = \sqrt{z \overline{z}}.$$

Géométriquement, c’est la distance de l’origine au point d’affixe $z$.

## Propriétés

Pour tous $z, z' \in \mathbb{C}$ :

- $|z z'| = |z| \, |z'|$ ;
- si $z' \neq 0$, $\left| \dfrac{z}{z'} \right| = \dfrac{|z|}{|z'|}$ ;
- inégalité triangulaire : $|z + z'| \leq |z| + |z'|$.

L’inégalité triangulaire vient du développement suivant (formule longue : sur un téléphone, elle défile de côté) :

$$|z + z'|^2 = |z|^2 + |z'|^2 + 2\,\mathrm{Re}\left(z\overline{z'}\right) \leq |z|^2 + |z'|^2 + 2|z|\,|z'| = \left(|z| + |z'|\right)^2.$$

## Exemple

$|1 + i| = \sqrt{1^2 + 1^2} = \sqrt{2}$.
