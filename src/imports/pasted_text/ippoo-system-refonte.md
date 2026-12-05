PROMPT — REFONTE COMPLÈTE DU SYSTÈME DE TARIFICATION, DE COTISATION, D’AFFILIATION ET DE COUVERTURE IPPOO

Mettre à jour l'ensemble du système IPPOO afin d'intégrer une nouvelle architecture complète de grille salariale, calcul automatique des cotisations, adhésion, cartes, couvertures, affiliation sanitaire, compléments sanitaires, paiements, renouvellements et génération des documents PDF.

La modification doit être effectuée à la fois sur le frontend, le backend, la base de données, les règles métier, les interfaces administratives, le moteur de calcul, les paiements, les notifications et les systèmes de génération PDF.

Le système doit fonctionner à partir d'une source tarifaire unique et centralisée.

Aucun écran, aucun PDF et aucune fonction ne doit recalculer ou réécrire les tarifs de manière indépendante.

---

1. NOUVELLE LOGIQUE GÉNÉRALE

Le principe fondamental du système est le suivant :

Profil de revenus → choix de la tranche salariale → identification automatique du tarif → calcul automatique de la cotisation → affichage du quota → paiement → activation du bouquet global IPPOO.

Lorsqu'une personne s'inscrit, elle doit obligatoirement pouvoir renseigner son profil de revenus à travers une nouvelle rubrique intégrée au formulaire d'inscription.

Cette rubrique doit être intitulée :

GRILLE SALARIALE

Elle doit présenter les différentes tranches de revenus sous forme de liste déroulante, de cartes sélectionnables ou d'un composant équivalent.

L'utilisateur sélectionne directement sa tranche.

Il ne doit pas avoir à saisir lui-même le montant de sa cotisation.

Une fois la tranche sélectionnée, le système doit automatiquement déterminer :

la tranche sélectionnée

le salaire de référence

le tarif de base

le complément fixe éventuel de 250 FCFA

la cotisation journalière finale

le montant correspondant à 31 jours

le bouquet de couvertures associé

les informations nécessaires au paiement

---

2. FORMULAIRE D'INSCRIPTION

Modifier le formulaire d'inscription existant.

Ajouter une rubrique obligatoire :

GRILLE SALARIALE

Question :

Dans quelle tranche de revenus vous situez-vous ?

Présenter les choix suivants :

20 000 – 39 000 FCFA

40 000 – 59 000 FCFA

60 000 – 79 000 FCFA

80 000 – 99 000 FCFA

100 000 – 119 000 FCFA

120 000 – 139 000 FCFA

140 000 – 159 000 FCFA

160 000 – 179 000 FCFA

180 000 – 199 000 FCFA

200 000 – 219 000 FCFA

220 000 – 239 000 FCFA

240 000 – 259 000 FCFA

260 000 – 279 000 FCFA

280 000 – 299 000 FCFA

300 000 FCFA et plus

L'utilisateur sélectionne une seule tranche.

Cette information doit être enregistrée dans le profil de l'utilisateur.

---

3. CALCUL AUTOMATIQUE APRÈS SÉLECTION

Dès que l'utilisateur sélectionne une tranche salariale, le système doit automatiquement effectuer le calcul dans le backend.

Le frontend ne doit pas déterminer lui-même le tarif.

Le frontend doit transmettre au backend l'identifiant de la tranche sélectionnée.

Exemple :

salary_range_id = XXXX

Le backend récupère ensuite les paramètres correspondants dans la table de configuration tarifaire.

Il détermine automatiquement :

salary_range

reference_salary

base_contribution

fixed_complement

daily_contribution

cycle_days

cycle_amount

---

4. SOURCE UNIQUE DE VÉRITÉ

Créer ou utiliser une table centralisée de configuration des tarifs.

Par exemple :

salary_contribution_rules

Cette table doit contenir au minimum :

id

tranche_min

tranche_max

salary_range_label

reference_salary

employee_rate

employer_rate

base_contribution

fixed_complement

daily_contribution

cycle_days

cycle_amount

active

effective_from

effective_until

created_at

updated_at

Toutes les interfaces et tous les documents doivent récupérer les tarifs depuis cette configuration.

Ne jamais coder les montants directement dans les composants frontend.

Ne jamais coder les montants directement dans les modèles PDF.

Ne jamais dupliquer les tarifs dans plusieurs fichiers.

---

5. CALCUL TECHNIQUE DE RÉFÉRENCE

Les paramètres techniques sont :

Charges salariales = 3,6 %

Charges patronales = 15,4 %

Total = 19 %

Le calcul technique de référence doit être :

Charges salariales = salaire de référence × 3,6 %

Charges patronales = salaire de référence × 15,4 %

Total charges = salaire de référence × 19 %

Puis :

Total charges ÷ 31

Puis :

(Total charges ÷ 31) + 48,38 FCFA

Cette valeur correspond au calcul technique de référence.

Le système doit conserver séparément cette valeur technique et la cotisation commerciale effectivement appliquée.

---

6. RÈGLE DU COMPLÉMENT FIXE DE 250 FCFA

Le complément de 250 FCFA doit être conservé.

Il ne faut surtout pas le supprimer.

Il s'agit d'un complément appliqué à certaines tranches selon la grille commerciale.

La règle à appliquer est :

De 20 000 à 39 000 FCFA

Cotisation commerciale :

250 FCFA/jour

De 40 000 à 59 000 FCFA

Cotisation de référence :

450 FCFA/jour

Complément fixe :

0 FCFA

Cotisation finale :

450 FCFA/jour

De 60 000 à 79 000 FCFA

Cotisation de référence :

550 FCFA/jour

Complément fixe :

0 FCFA

Cotisation finale :

550 FCFA/jour

De 80 000 à 99 000 FCFA

Cotisation de référence :

600 FCFA/jour

Complément fixe :

0 FCFA

Cotisation finale :

600 FCFA/jour

À partir de 100 000 FCFA

Le complément fixe de 250 FCFA/jour est appliqué à la cotisation de référence.

La formule devient :

Cotisation finale = cotisation de référence + 250 FCFA

---

7. GRILLE COMMERCIALE FINALE À UTILISER

La grille doit être enregistrée exactement comme suit :

Tranche de revenus| Cotisation de référence| Complément fixe| Cotisation finale / jour
20 000 – 39 000| 250| 0| 250 FCFA
40 000 – 59 000| 450| 0| 450 FCFA
60 000 – 79 000| 550| 0| 550 FCFA
80 000 – 99 000| 600| 0| 600 FCFA
100 000 – 119 000| 700| 250| 950 FCFA
120 000 – 139 000| 800| 250| 1 050 FCFA
140 000 – 159 000| 950| 250| 1 200 FCFA
160 000 – 179 000| 1 050| 250| 1 300 FCFA
180 000 – 199 000| 1 200| 250| 1 450 FCFA
200 000 – 219 000| 1 300| 250| 1 550 FCFA
220 000 – 239 000| 1 450| 250| 1 700 FCFA
240 000 – 259 000| 1 650| 250| 1 900 FCFA
260 000 – 279 000| 1 750| 250| 2 000 FCFA
280 000 – 299 000| 1 850| 250| 2 100 FCFA
300 000 et plus| 2 000| 250| 2 250 FCFA

IMPORTANT :

La colonne Cotisation finale / jour est le montant que l'utilisateur doit réellement payer.

Ne jamais refaire une nouvelle addition ailleurs dans le système.

Par exemple :

100 000 – 119 000

700 + 250 = 950 FCFA

Le système enregistre donc 950 FCFA comme tarif journalier final.

Il ne doit pas ajouter une deuxième fois 250 FCFA.

---

8. MONTANT SUR LE CYCLE DE 31 JOURS

Le cycle standard est fixé à :

31 jours

Le montant du cycle est toujours calculé selon :

cotisation journalière finale × 31

Les montants sont donc :

Cotisation / jour| Montant 31 jours
250 FCFA| 7 750 FCFA
450 FCFA| 13 950 FCFA
550 FCFA| 17 050 FCFA
600 FCFA| 18 600 FCFA
950 FCFA| 29 450 FCFA
1 050 FCFA| 32 550 FCFA
1 200 FCFA| 37 200 FCFA
1 300 FCFA| 40 300 FCFA
1 450 FCFA| 44 950 FCFA
1 550 FCFA| 48 050 FCFA
1 700 FCFA| 52 700 FCFA
1 900 FCFA| 58 900 FCFA
2 000 FCFA| 62 000 FCFA
2 100 FCFA| 65 100 FCFA
2 250 FCFA| 69 750 FCFA

Le système doit calculer ces montants automatiquement.

Ne pas les saisir manuellement dans le frontend.

---

9. AFFICHAGE AUTOMATIQUE DANS LE FORMULAIRE

Après sélection de la tranche salariale, afficher immédiatement un récapitulatif dynamique.

Exemple :

Votre tranche de revenus

100 000 – 119 000 FCFA

Cotisation de référence

700 FCFA / jour

Complément fixe

250 FCFA / jour

Votre cotisation

950 FCFA / jour

Cycle de cotisation

31 jours

Montant du cycle

29 450 FCFA

Couvertures incluses

Bouquet global IPPOO

Cet affichage doit être généré automatiquement par le backend.

---

10. LE QUOTA DE COTISATION

Le système doit utiliser la notion de quota de cotisation.

Le quota correspond à la cotisation journalière finale déterminée à partir de la grille salariale.

Exemple :

Profil :

100 000 – 119 000 FCFA

Quota :

950 FCFA/jour

Cycle :

31 jours

Montant :

29 450 FCFA

Le quota doit être enregistré dans le profil de l'adhérent et dans son abonnement actif.

---

11. COTISATION PRINCIPALE GLOBALE

La cotisation principale ne correspond pas à une seule couverture.

Lorsqu'un utilisateur paie son quota de cotisation, il bénéficie automatiquement du bouquet global de couvertures IPPOO.

Il ne doit donc pas être obligé de sélectionner :

une couverture administrative,

une couverture santé,

une autre couverture,

etc.

Le paiement principal active automatiquement les couvertures prévues dans le bouquet.

La logique doit être :

1 cotisation principale → bouquet global de couvertures IPPOO.

---

12. LES 11 FORMULES

Le système IPPOO comporte 11 formules existantes.

Les 11 formules doivent être conservées.

Ne pas les transformer en 11 paiements séparés.

Ne pas créer une facturation indépendante pour chaque formule si elles sont actuellement rattachées au bouquet principal.

Le paiement de la cotisation principale doit permettre l'activation des couvertures prévues par le bouquet.

Si les noms et paramètres des 11 formules existent déjà dans la base de données, les conserver.

L'IA doit d'abord identifier ces 11 formules dans le système existant avant de modifier leur logique.

Ne supprimer aucune formule existante.

---

13. CARTES IPPOO

Les cartes IPPOO restent séparées de la grille salariale.

Les cartes actuellement définies sont :

FIRST CARD — 1 500 FCFA

JUMP CARD — à partir de 3 000 FCFA

DREAM CARD — à partir de 5 000 FCFA

BIZZ CARD — à partir de 7 500 FCFA

WIN CARD — à partir de 10 000 FCFA

Les cartes correspondent à des niveaux d'accès, de services et d'accompagnement dans l'écosystème IPPOO.

Elles ne doivent pas être confondues avec :

la tranche salariale,

la cotisation principale,

ou le complément sanitaire.

Le système doit conserver ces trois informations séparément.

---

14. COUVERTURE SANITAIRE DE BASE

La couverture sanitaire de base comprise dans le bouquet principal doit permettre la couverture du noyau familial suivant.

Configuration 1

Adhérent

Conjoint

Enfant 1

Enfant 2

Configuration 2

Adhérent

Conjoint

Enfant

Un parent ou membre familial éligible

Le parent ou membre familial peut notamment être :

le père,

la mère,

ou un frère de l'adhérent,

selon les règles d'éligibilité définies par IPPOO.

Cette composition concerne uniquement la couverture sanitaire.

Elle ne modifie pas les autres couvertures du bouquet.

---

15. COMPLÉMENT SANITAIRE

Le complément sanitaire est totalement séparé de la cotisation principale.

Il intervient uniquement lorsqu'un adhérent souhaite ajouter un bénéficiaire supplémentaire à sa couverture santé.

Le complément ne constitue pas :

une nouvelle carte,

une nouvelle adhésion,

une nouvelle cotisation principale,

ou une nouvelle formule.

Il constitue uniquement une extension de la couverture sanitaire.

---

16. TARIFICATION DES COMPLÉMENTS SANITAIRES

Pour les bénéficiaires supplémentaires :

Enfant

350 FCFA/jour

31 jours :

10 850 FCFA

Adulte

550 FCFA/jour

31 jours :

17 050 FCFA

Senior

750 FCFA/jour

31 jours :

23 250 FCFA

Ces montants doivent être gérés séparément de la cotisation principale.

---

17. LOGIQUE D'AJOUT D'UN BÉNÉFICIAIRE

Lorsqu'un adhérent clique sur :

Ajouter un bénéficiaire

le système doit ouvrir le module de complément sanitaire.

L'utilisateur sélectionne :

Enfant

Adulte

ou

Senior

Le backend récupère automatiquement le tarif.

Exemple :

type = enfant

daily_rate = 350 FCFA

cycle_days = 31

cycle_amount = 10 850 FCFA

Le système ne doit jamais demander à l'utilisateur de saisir lui-même le prix.

---

18. EXEMPLE COMPLET D'UN ADHÉRENT

Un utilisateur s'inscrit.

Dans la rubrique Grille salariale, il sélectionne :

100 000 – 119 000 FCFA

Le backend récupère :

cotisation de référence = 700 FCFA

complément fixe = 250 FCFA

cotisation finale = 950 FCFA/jour

cycle = 31 jours

montant = 29 450 FCFA

Le système affiche automatiquement :

Votre quota de cotisation est de 950 FCFA par jour.

Votre cotisation sur 31 jours est de 29 450 FCFA.

Après paiement, le bouquet global IPPOO est activé.

La couverture sanitaire de base est ensuite configurée avec les bénéficiaires autorisés.

---

19. EXEMPLE AVEC COMPLÉMENT SANTÉ

Le même utilisateur souhaite ajouter un enfant supplémentaire.

La cotisation principale reste :

950 FCFA/jour

Le complément santé devient :

350 FCFA/jour

Le système doit afficher séparément :

Cotisation principale : 950 FCFA/jour

Complément enfant : 350 FCFA/jour

Total quotidien à payer : 1 300 FCFA/jour

Sur 31 jours :

1 300 × 31 = 40 300 FCFA

Mais dans la base de données, les deux éléments doivent rester distincts :

principal = 950

health_addon_child = 350

total = 1 300

Cela permettra de connaître précisément la part correspondant à l'adhésion principale et celle correspondant au complément sanitaire.

---

20. BASE DE DONNÉES

Prévoir une structure permettant notamment de stocker :

Profil utilisateur

user_id

salary_range_id

income_range

reference_salary

Cotisation principale

base_contribution

fixed_complement

daily_contribution

cycle_days

cycle_amount

subscription_status

start_date

activation_date

expiration_date

Carte

card_type

card_price

card_status

Couverture

coverage_id

coverage_type

coverage_status

Bénéficiaires

beneficiary_id

user_id

relationship

category

is_base_beneficiary

is_additional_beneficiary

Complément santé

addon_type

daily_rate

cycle_days

cycle_amount

start_date

expiration_date

status

---

21. HISTORIQUE DES TARIFS

Les tarifs doivent être versionnés.

Lorsqu'un tarif change à l'avenir, les anciennes souscriptions doivent conserver le tarif qui était applicable au moment de leur activation.

Ne jamais recalculer rétroactivement une ancienne transaction avec un nouveau tarif.

Chaque transaction doit conserver une copie des paramètres tarifaires utilisés au moment du paiement.

---

22. ADMINISTRATION

Créer une interface d'administration permettant de gérer la grille.

L'administrateur doit pouvoir consulter et modifier :

les tranches salariales,

les salaires de référence,

les taux,

les cotisations de référence,

les compléments fixes,

les cotisations finales,

le nombre de jours du cycle,

les tarifs des compléments santé,

les catégories de bénéficiaires.

Toute modification doit être historisée.

---

23. CONTRÔLE AUTOMATIQUE DES CALCULS

Ajouter des validations backend.

Le système doit vérifier :

cotisation finale = cotisation de référence + complément fixe

lorsque le complément fixe est applicable.

Puis :

montant cycle = cotisation finale × 31

Pour les compléments :

montant complément = tarif bénéficiaire × 31

Le système doit refuser ou signaler toute incohérence entre les valeurs enregistrées.

Exemple :

Si base = 700

complément = 250

cotisation finale doit obligatoirement être 950.

Il ne doit jamais être possible d'enregistrer 700, 850 ou 1 200 comme résultat de cette règle.

---

24. PDF ET DOCUMENTS

Mettre à jour tous les systèmes de génération PDF de IPPOO.

Identifier tous les modèles PDF existants et vérifier qu'ils utilisent le nouveau moteur tarifaire.

Cela comprend notamment :

PDF de couverture santé

attestation de couverture

attestation d'adhésion

reçus

factures

documents d'affiliation

documents de bénéficiaires

documents de renouvellement

relevés de cotisation

historiques

et tous les autres documents générés par l'application.

Aucun PDF ne doit conserver une ancienne grille tarifaire.

---

25. PDF DE COUVERTURE SANTÉ

Le PDF de couverture santé doit être entièrement mis à jour.

Il doit afficher notamment :

nom et identité de l'adhérent,

numéro d'adhérent,

tranche salariale,

cotisation principale,

quota journalier,

période de couverture,

date de début,

date d'expiration,

statut,

composition familiale de base,

liste des bénéficiaires de base,

lien familial,

catégorie du bénéficiaire,

bénéficiaires supplémentaires,

type de complément,

tarif complémentaire,

période de complément,

statut de chaque bénéficiaire.

Le document doit séparer visuellement :

COUVERTURE SANITAIRE DE BASE

et

COMPLÉMENTS SANITAIRES

Un bénéficiaire supplémentaire ne doit jamais être présenté comme faisant partie du noyau familial couvert automatiquement.

---

26. REÇUS ET FACTURES

Les reçus et factures doivent distinguer :

Cotisation principale

et, lorsqu'il existe :

Complément sanitaire

Exemple :

Cotisation principale

950 FCFA/jour × 31 jours

29 450 FCFA

Complément enfant

350 FCFA/jour × 31 jours

10 850 FCFA

Total

40 300 FCFA

Cette distinction doit être conservée dans les données et apparaître dans les documents lorsque nécessaire.

---

27. INTERFACE DE PAIEMENT

Avant paiement, afficher un récapitulatif complet.

Cotisation principale

Tranche salariale

Cotisation journalière

Nombre de jours

Montant du cycle

Compléments

Nombre de bénéficiaires supplémentaires

Catégorie

Tarif

Nombre de jours

Montant

Total

Montant total à payer.

Le paiement doit être généré à partir des données calculées par le backend.

Le frontend ne doit pas envoyer un montant arbitraire.

Le backend doit recalculer et vérifier le montant avant de créer la transaction.

---

28. SÉCURITÉ DU CALCUL

Ne jamais faire confiance au montant transmis par le frontend.

Le frontend peut envoyer :

salary_range_id

card_id

beneficiary_ids

addon_types

Mais le backend doit recalculer :

daily_contribution

cycle_amount

addon_amount

total_amount

Le montant final de paiement doit être généré côté serveur.

Cela évite qu'un utilisateur modifie manuellement le montant depuis le navigateur.

---

29. TESTS OBLIGATOIRES

Tester chaque tranche salariale.

Pour chaque tranche, vérifier :

sélection dans le formulaire,

identification backend,

tarif de référence,

complément de 250 lorsque applicable,

cotisation finale,

montant 31 jours,

affichage frontend,

paiement,

reçu,

facture,

PDF,

historique.

Tester également :

un adhérent sans complément santé ;

un adhérent avec un enfant supplémentaire ;

un adhérent avec un adulte supplémentaire ;

un adhérent avec un senior supplémentaire ;

un adhérent avec plusieurs bénéficiaires supplémentaires.

---

30. TESTS DE COHÉRENCE TARIFAIRE

Effectuer automatiquement les contrôles suivants.

Pour 100 000 – 119 000 :

700 + 250 = 950

950 × 31 = 29 450

Pour 120 000 – 139 000 :

800 + 250 = 1 050

1 050 × 31 = 32 550

Pour 200 000 – 219 000 :

1 300 + 250 = 1 550

1 550 × 31 = 48 050

Pour 240 000 – 259 000 :

1 650 + 250 = 1 900

1 900 × 31 = 58 900

Pour 280 000 – 299 000 :

1 850 + 250 = 2 100

2 100 × 31 = 65 100

Pour 300 000 et plus :

2 000 + 250 = 2 250

2 250 × 31 = 69 750

Ces résultats doivent être utilisés comme tests de référence.

---

31. RÈGLE FINALE DU SYSTÈME

Le fonctionnement attendu est :

INSCRIPTION

↓

Choix de la grille salariale

↓

Identification automatique de la tranche

↓

Récupération du tarif de référence

↓

Application automatique du complément fixe de 250 FCFA lorsque la règle s'applique

↓

Calcul de la cotisation journalière finale

↓

Calcul du cycle de 31 jours

↓

Affichage automatique du quota de cotisation

↓

Confirmation

↓

Paiement

↓

Activation de l'adhésion

↓

Activation du bouquet global IPPOO

↓

Configuration de la couverture sanitaire de base

↓

Ajout éventuel de bénéficiaires supplémentaires

↓

Calcul automatique des compléments santé

↓

Génération des documents

↓

Suivi et renouvellement

---

32. CONSIGNE ABSOLUE À L'IA DE DÉVELOPPEMENT

Avant de modifier le code, analyser l'architecture existante afin d'identifier :

les tables tarifaires,

les tables utilisateurs,

les tables de souscription,

les tables de cartes,

les tables de couverture,

les tables de bénéficiaires,

les fonctions de calcul,

les fonctions de paiement,

les composants du formulaire d'inscription,

les composants d'affichage des tarifs,

les modèles PDF,

les fonctions de génération PDF,

les reçus,

les factures,

les notifications,

les tableaux de bord.

Identifier toutes les anciennes règles tarifaires susceptibles d'entrer en conflit avec cette nouvelle architecture.

Ne pas créer plusieurs systèmes de calcul parallèles.

Créer ou utiliser un moteur tarifaire centralisé.

Le backend doit constituer la source de vérité pour tous les calculs.

Le frontend doit uniquement afficher les résultats retournés par le backend.

Les PDF doivent également récupérer les mêmes données.

Les paiements doivent être calculés et validés par le backend.

Les anciennes transactions doivent être conservées.

Aucune donnée historique ne doit être supprimée.

Aucune ancienne transaction ne doit être recalculée avec les nouveaux tarifs.

L'objectif est d'obtenir une cohérence totale entre :

formulaire d'inscription

profil utilisateur

backend

base de données

cotisation

paiement

couvertures

bénéficiaires

tableau de bord

reçus

factures

PDF de couverture santé

autres PDF

notifications

et

historique des transactions.

La règle centrale à respecter est :

L'utilisateur choisit sa tranche salariale. Le système détermine automatiquement son quota de cotisation. Le paiement de ce quota active son bouquet global IPPOO. Le complément sanitaire n'est ajouté que lorsqu'un bénéficiaire supplémentaire est demandé.