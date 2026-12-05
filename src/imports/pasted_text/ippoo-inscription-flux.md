PROMPT — CONSTRUCTION DU FLUX D'INSCRIPTION, DU PROFIL CLIENT ET DU SCHÉMA DE DONNÉES IPPOO

OBJECTIF GÉNÉRAL

Refondre et structurer entièrement le flux d'inscription client IPPOO afin que chaque information saisie, sélectionnée, cochée ou calculée pendant l'inscription soit enregistrée, traçable et réutilisable dans la création du compte client.

Le parcours d'inscription ne doit pas être un simple formulaire temporaire.

Il doit constituer le premier processus de création du dossier numérique du client.

Toutes les données collectées pendant l'inscription doivent être persistées dans la base de données et servir ensuite à construire :

- le compte utilisateur ;
- le profil client ;
- le profil économique ;
- le profil professionnel ;
- la grille salariale ;
- la cotisation applicable ;
- les informations d'adhésion ;
- les informations de couverture ;
- les éventuels bénéficiaires ;
- les paramètres de suivi ;
- l'espace personnel du client ;
- l'historique du parcours d'inscription.

Aucune information saisie pendant l'inscription ne doit être perdue.

---

1. FLUX GLOBAL DE L'INSCRIPTION

Le parcours doit être structuré selon la logique suivante :

INSCRIPTION

↓

Informations personnelles

↓

Informations de contact

↓

Situation personnelle et familiale

↓

Situation professionnelle

↓

Activité / secteur d'activité

↓

Profil économique

↓

Sélection de la grille salariale

↓

Calcul automatique de la cotisation

↓

Présentation de la cotisation personnelle

↓

Validation des informations

↓

Création du compte

↓

Création du profil client

↓

Création de l'adhésion IPPOO

↓

Activation du dossier

↓

Accès à l'espace client

---

2. ÉTAPE 1 — INFORMATIONS PERSONNELLES

Le formulaire doit collecter toutes les informations nécessaires à l'identification du client.

Prévoir notamment :

- nom ;
- prénom ;
- date de naissance ;
- sexe ;
- nationalité lorsque nécessaire ;
- pièce d'identification lorsque nécessaire ;
- numéro de pièce ;
- photo lorsque nécessaire ;
- situation matrimoniale ;
- autres informations personnelles nécessaires au fonctionnement du compte.

Chaque information doit être enregistrée dans la base de données.

Ne pas conserver ces informations uniquement dans le frontend.

---

3. ÉTAPE 2 — INFORMATIONS DE CONTACT

Collecter notamment :

- numéro de téléphone ;
- adresse email ;
- adresse ;
- pays ;
- région ;
- ville ;
- quartier ;
- informations complémentaires d'adresse ;
- moyen de contact privilégié.

Le numéro de téléphone et/ou l'adresse email utilisés pour l'inscription doivent être reliés au compte utilisateur.

---

4. ÉTAPE 3 — SITUATION FAMILIALE

Collecter les informations nécessaires à la compréhension de la situation familiale du client.

Prévoir notamment :

- situation matrimoniale ;
- présence d'un conjoint ;
- nombre d'enfants ;
- personnes à charge ;
- informations pertinentes pour la couverture santé.

Les membres de la famille ne doivent pas être simplement enregistrés dans un champ texte.

Créer des enregistrements structurés lorsque les informations sont nécessaires à la couverture ou au suivi.

---

5. ÉTAPE 4 — PROFIL PROFESSIONNEL

Le client doit renseigner son activité.

Prévoir notamment :

- statut professionnel ;
- profession ;
- secteur d'activité ;
- activité principale ;
- activité secondaire lorsque nécessaire ;
- type d'activité ;
- employé ;
- indépendant ;
- entrepreneur ;
- commerçant ;
- artisan ;
- étudiant ;
- travailleur informel ;
- autre catégorie définie par IPPOO.

Les choix effectués doivent être enregistrés dans une structure de données exploitable par le backend.

---

6. ÉTAPE 5 — PROFIL ÉCONOMIQUE

Collecter les informations permettant de déterminer correctement le profil économique du client.

Le système doit notamment pouvoir enregistrer :

- niveau de revenus déclaré ;
- fréquence des revenus ;
- source principale de revenus ;
- source secondaire ;
- situation économique ;
- activité génératrice de revenus ;
- autres informations utilisées par IPPOO pour l'évaluation du profil.

Ces informations doivent être conservées indépendamment de la grille salariale finale.

---

7. ÉTAPE 6 — CHOIX DE LA GRILLE SALARIALE

Cette étape est fondamentale.

Le client doit disposer d'un champ clairement identifié :

« Ma grille salariale / tranche de revenus »

Le client sélectionne sa propre tranche.

Exemple :

40 000 – 59 000 FCFA

ou toute autre tranche définie dans la grille officielle IPPOO.

Le système doit enregistrer :

- la tranche sélectionnée ;
- son identifiant ;
- son libellé ;
- le revenu de référence associé ;
- la date de sélection ;
- la version de la grille utilisée.

---

8. RÈGLE ABSOLUE : LE CLIENT NE VOIT QUE SA COTISATION

Le client ne doit jamais voir les cotisations correspondant aux autres tranches.

Exemple :

Si le client sélectionne :

40 000 – 59 000 FCFA

le système doit uniquement lui présenter :

Votre cotisation : X FCFA / jour

et le montant correspondant au cycle prévu.

Il ne doit pas afficher :

- la cotisation de la tranche 60 000 – 79 000 ;
- celle de 80 000 – 99 000 ;
- celle de 100 000 – 119 000 ;
- etc.

Les autres barèmes peuvent exister dans le backend comme configuration tarifaire, mais ils ne doivent pas être exposés au client.

---

9. CALCUL BACKEND DE LA COTISATION

Le calcul de la cotisation doit être effectué côté backend.

Le frontend ne doit jamais être la source de vérité du montant.

Le fonctionnement doit être :

grille salariale sélectionnée

↓

identification de la tranche

↓

récupération du quota correspondant

↓

calcul du montant du cycle

↓

retour du montant applicable au client

Le backend doit être la source officielle de la cotisation.

Le client ne doit pas pouvoir modifier manuellement le montant.

---

10. COTISATION GLOBALE IPPOO

La cotisation calculée à partir de la grille salariale correspond à la cotisation globale d'adhésion au package IPPOO.

Elle ne correspond pas à une micro-assurance individuelle.

Elle donne accès à l'ensemble des micro-assurances/services compris dans le package IPPOO selon les règles du dispositif.

Ne jamais multiplier la cotisation par le nombre de micro-assurances.

---

11. CRÉATION D'UN SNAPSHOT DE COTISATION

Lors de la validation de l'inscription, enregistrer une copie des éléments ayant servi au calcul.

Créer notamment un :

subscription_pricing_snapshot

contenant :

- tranche sélectionnée ;
- revenu de référence ;
- quota journalier ;
- durée du cycle ;
- montant du cycle ;
- version du barème ;
- date du calcul ;
- date de validation.

Cela permet de conserver la situation tarifaire exacte au moment de l'inscription.

Si le barème est modifié ultérieurement, l'historique du client ne doit pas être réécrit.

---

12. CRÉATION DU COMPTE UTILISATEUR

Une fois l'inscription finalisée, créer le compte utilisateur.

Créer une relation entre :

authentification

et

profil client IPPOO.

Le compte doit disposer d'un identifiant unique.

Ne jamais utiliser uniquement le numéro de téléphone ou l'email comme identifiant interne.

---

13. CRÉATION DU PROFIL CLIENT

Créer une table dédiée au profil client.

Le profil doit être relié au compte utilisateur.

Il doit permettre de retrouver :

- identité ;
- coordonnées ;
- situation familiale ;
- situation professionnelle ;
- profil économique ;
- grille salariale ;
- statut d'adhésion ;
- date d'inscription ;
- date de création ;
- date de dernière modification.

---

14. SCHÉMA DE DONNÉES À CRÉER

Mettre en place au minimum les tables suivantes.

users

Compte technique d'authentification.

Champs principaux :

- id ;
- email ;
- téléphone ;
- password/auth provider ;
- statut ;
- created_at ;
- updated_at.

---

client_profiles

Profil principal du client.

Champs :

- id ;
- user_id ;
- customer_number ;
- first_name ;
- last_name ;
- date_of_birth ;
- gender ;
- marital_status ;
- nationality ;
- status ;
- created_at ;
- updated_at.

---

contact_information

Informations de contact.

Champs :

- id ;
- client_id ;
- phone ;
- email ;
- address ;
- country ;
- region ;
- city ;
- district ;
- additional_address ;
- is_primary ;
- created_at ;
- updated_at.

---

professional_profiles

Profil professionnel.

Champs :

- id ;
- client_id ;
- professional_status ;
- profession ;
- activity_type ;
- sector ;
- main_activity ;
- secondary_activity ;
- employer ;
- employment_status ;
- created_at ;
- updated_at.

---

economic_profiles

Profil économique.

Champs :

- id ;
- client_id ;
- declared_income ;
- income_frequency ;
- main_income_source ;
- secondary_income_source ;
- economic_status ;
- assessment_status ;
- assessed_at ;
- created_at ;
- updated_at.

---

salary_brackets

Référentiel des tranches salariales.

Champs :

- id ;
- code ;
- label ;
- minimum_income ;
- maximum_income ;
- reference_income ;
- daily_contribution ;
- cycle_days ;
- status ;
- version ;
- effective_from ;
- effective_until ;
- created_at ;
- updated_at.

Cette table constitue le référentiel des barèmes.

---

client_salary_selections

Historique de la sélection de la grille par le client.

Champs :

- id ;
- client_id ;
- salary_bracket_id ;
- declared_income ;
- selected_at ;
- selected_by ;
- status ;
- version.

Ne jamais écraser les anciennes sélections.

---

pricing_calculations

Historique des calculs effectués.

Champs :

- id ;
- client_id ;
- salary_bracket_id ;
- reference_income ;
- daily_contribution ;
- cycle_days ;
- cycle_amount ;
- pricing_version ;
- calculated_at ;
- calculation_status.

---

subscription_pricing_snapshots

Copie immuable du tarif applicable au moment de la souscription.

Champs :

- id ;
- client_id ;
- subscription_id ;
- bracket_label ;
- reference_income ;
- daily_amount ;
- cycle_days ;
- cycle_amount ;
- pricing_version ;
- captured_at.

---

memberships

Adhésion globale IPPOO.

Champs :

- id ;
- client_id ;
- membership_number ;
- status ;
- start_date ;
- activation_date ;
- expiry_date ;
- pricing_snapshot_id ;
- created_at ;
- updated_at.

---

package_memberships

Association entre l'adhésion et le package IPPOO.

Champs :

- id ;
- membership_id ;
- package_id ;
- status ;
- activated_at ;
- expires_at.

---

insurance_products

Référentiel des 11 micro-assurances/services.

Champs :

- id ;
- code ;
- name ;
- description ;
- coverage_description ;
- status ;
- created_at ;
- updated_at.

---

membership_coverages

Association entre l'adhérent et les couvertures incluses dans son package.

Champs :

- id ;
- membership_id ;
- insurance_product_id ;
- status ;
- activated_at ;
- expires_at.

Cette table permet de savoir précisément quelles couvertures sont associées à l'adhésion.

---

family_members

Membres de la famille déclarés.

Champs :

- id ;
- client_id ;
- first_name ;
- last_name ;
- date_of_birth ;
- gender ;
- relationship ;
- category ;
- is_base_beneficiary ;
- created_at ;
- updated_at.

---

health_beneficiaries

Bénéficiaires de la couverture santé.

Champs :

- id ;
- client_id ;
- family_member_id ;
- beneficiary_type ;
- relationship ;
- coverage_type ;
- status ;
- created_at ;
- updated_at.

---

health_complements

Compléments de couverture santé.

Champs :

- id ;
- client_id ;
- beneficiary_id ;
- category ;
- daily_amount ;
- cycle_days ;
- cycle_amount ;
- start_date ;
- expiry_date ;
- status ;
- created_at ;
- updated_at.

---

profile_adjustments

Ajustements liés à une éventuelle sous-évaluation du profil.

Champs :

- id ;
- client_id ;
- previous_bracket_id ;
- new_bracket_id ;
- previous_daily_amount ;
- new_daily_amount ;
- difference_amount ;
- reason ;
- assessment_reference ;
- assessed_by ;
- assessed_at ;
- effective_from ;
- effective_until ;
- status.

Cette table doit être séparée des compléments santé.

---

registration_sessions

Suivi du parcours d'inscription.

Champs :

- id ;
- session_id ;
- client_id lorsque déjà créé ;
- current_step ;
- status ;
- started_at ;
- last_activity_at ;
- completed_at.

---

registration_data

Données saisies pendant le parcours avant finalisation.

Champs :

- id ;
- registration_session_id ;
- section ;
- field_name ;
- field_value ;
- field_type ;
- created_at ;
- updated_at.

Cette table permet notamment de reprendre une inscription interrompue.

---

registration_events

Journal de toutes les étapes importantes.

Champs :

- id ;
- registration_session_id ;
- event_type ;
- step ;
- actor_id ;
- metadata ;
- created_at.

Exemples :

- inscription commencée ;
- informations personnelles validées ;
- profil professionnel renseigné ;
- grille salariale sélectionnée ;
- cotisation calculée ;
- inscription validée ;
- compte créé ;
- adhésion créée.

---

15. TRAÇABILITÉ COMPLÈTE

Chaque étape importante doit être enregistrée.

Le système doit pouvoir répondre à :

Quand l'utilisateur s'est-il inscrit ?

Quelles informations a-t-il déclarées ?

Quelle tranche salariale a-t-il sélectionnée ?

Quelle version du barème était active ?

Quel montant lui a été calculé ?

Quand ce calcul a-t-il été effectué ?

Quand le compte a-t-il été créé ?

Quand l'adhésion a-t-elle été créée ?

Quelle couverture a été activée ?

Qui a effectué une éventuelle modification ?

---

16. AUCUNE DONNÉE NE DOIT ÊTRE PERDUE

Ne jamais faire dépendre la création du profil final uniquement des données présentes dans le formulaire frontend.

À chaque étape importante, les données doivent être persistées.

En cas de :

- fermeture de l'application ;
- perte de connexion ;
- actualisation ;
- retour en arrière ;
- interruption ;
- changement d'appareil ;

les données déjà enregistrées doivent pouvoir être récupérées.

---

17. FINALISATION TRANSACTIONNELLE

Lorsque l'utilisateur clique sur :

« Finaliser mon inscription »

le backend doit effectuer une opération transactionnelle.

La logique doit être :

1. valider les données ;
2. vérifier la cohérence ;
3. vérifier la grille salariale ;
4. recalculer la cotisation côté backend ;
5. créer le compte ;
6. créer le profil client ;
7. créer le profil professionnel ;
8. créer le profil économique ;
9. enregistrer la sélection salariale ;
10. créer le snapshot tarifaire ;
11. créer l'adhésion ;
12. rattacher le package ;
13. rattacher les couvertures ;
14. enregistrer les bénéficiaires déclarés ;
15. enregistrer l'événement de finalisation ;
16. marquer l'inscription comme terminée.

Si une étape critique échoue, ne pas laisser une création partielle incohérente.

Utiliser une transaction de base de données lorsque l'architecture le permet.

---

18. IDENTIFIANTS ET RELATIONS

Toutes les tables doivent être reliées par des clés étrangères.

Exemple :

users

→ client_profiles

→ professional_profiles

→ economic_profiles

→ client_salary_selections

→ memberships

→ membership_coverages

→ health_beneficiaries

→ health_complements

Chaque client doit pouvoir être retrouvé à travers un identifiant client unique.

---

19. HISTORISATION

Ne pas écraser les anciennes données importantes.

Lorsqu'un client change de tranche ou qu'une réévaluation est effectuée, créer une nouvelle version/enregistrement.

Conserver :

ancienne situation

nouvelle situation

date du changement

motif

auteur du changement

version du barème

Cela est indispensable pour assurer la traçabilité.

---

20. SÉCURITÉ

Un client ne doit pouvoir consulter que ses propres informations.

Il ne doit jamais pouvoir récupérer les données d'un autre client en modifiant un ID dans une requête.

Mettre en place les règles d'autorisation nécessaires au niveau backend et base de données.

Les données tarifaires des autres tranches ne doivent pas être exposées dans les réponses API destinées au client.

Le backend peut posséder l'ensemble du référentiel salarial, mais le frontend client ne reçoit que :

la tranche du client

et

la cotisation applicable au client.

---

21. ESPACE CLIENT APRÈS INSCRIPTION

Après finalisation, l'utilisateur doit arriver dans son espace personnel.

Il doit pouvoir retrouver :

MON PROFIL

Ses informations personnelles.

MA SITUATION

Informations professionnelles et économiques.

MA GRILLE SALARIALE

Sa tranche uniquement.

MA COTISATION

Son quota journalier et son montant de cycle.

MON PACKAGE IPPOO

Les 11 micro-assurances/services auxquels son adhésion donne accès.

MA COUVERTURE SANTÉ

Le titulaire et les bénéficiaires.

MES COMPLÉMENTS

Les éventuels bénéficiaires supplémentaires et leurs cotisations.

MON HISTORIQUE

Inscriptions, paiements, modifications et renouvellements.

---

22. RÈGLE FINALE DU SYSTÈME

Le parcours doit respecter cette architecture :

DONNÉES SAISIES

↓

DONNÉES PERSISTÉES

↓

PROFIL CLIENT

↓

ÉVALUATION DU PROFIL

↓

SÉLECTION DE LA GRILLE SALARIALE

↓

CALCUL BACKEND DE LA COTISATION

↓

SNAPSHOT DU BARÈME

↓

ADHÉSION IPPOO

↓

PACKAGE GLOBAL

↓

COUVERTURES

↓

ESPACE CLIENT

Aucune étape ne doit fonctionner « en l'air ».

Toute donnée importante doit avoir une destination claire dans la base de données.

Toute donnée calculée doit être traçable.

Toute modification importante doit être historisée.

Toute relation entre les données doit être définie par des clés et des relations explicites.

Le système doit être conçu pour que l'intégralité du parcours d'inscription puisse être reconstituée ultérieurement à partir de la base de données.