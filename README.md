# KSavicoGest — KS Ferme intégrée

Application web de gestion avicole multi-fermes construite avec Next.js 15.5 (LTS), React 19, TypeScript, Supabase Auth et PostgreSQL. Charte : bleu marine et rouge bordeaux, touches dorées (deux thèmes commutables depuis la barre du haut).

## Contenu de cette version

- Authentification par e-mail/mot de passe Supabase, middleware de protection des pages (`src/middleware.ts` : tout visiteur non connecté est redirigé vers `/login`, puis renvoyé vers la page demandée après connexion) et déconnexion.
- Gestion multi-fermes avec création atomique d'une ferme et attribution du rôle propriétaire.
- Modules CRUD : fermes, bâtiments, cycles d'élevage, relevés quotidiens matin/soir, types d'aliments, mouvements de stock, fournisseurs, interventions sanitaires, ponte, clients, ventes, comptes, trésorerie, investissements et membres/permissions.
- Références aux cycles, bâtiments, fournisseurs, clients, types d'aliments et comptes proposées par listes déroulantes dans les formulaires.
- Calcul des stocks théoriques et alertes de seuil, vue financière par cycle.
- Journal d'audit SQL sur les modifications métier.
- Pièces justificatives privées attachables aux transactions de trésorerie (PDF, JPG, PNG, CSV, XLSX).
- Export CSV compatible Excel et impression navigateur (choisir « Enregistrer au format PDF »).
- Tableau de bord, vigilance sanitaire à 7 jours, rapport de rentabilité par cycle.
- Interface responsive desktop/tablette/mobile.

## Prérequis

- Node.js 20 ou plus récent et npm
- Un projet Supabase (PostgreSQL + Auth + Storage)
- Un compte Vercel pour le déploiement

## Démarrage local

```bash
npm install
cp .env.example .env.local
```

Renseigner `.env.local` avec les valeurs de **Project Settings → API** de Supabase :

```env
NEXT_PUBLIC_SUPABASE_URL=https://VOTRE-PROJET.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=VOTRE_CLE_PUBLISHABLE_OU_ANON
```

Puis :

```bash
npm run dev
```

Ouvrir http://localhost:3000. Ne jamais mettre une clé `service_role` dans une variable `NEXT_PUBLIC_*` ni dans le navigateur.

## Initialiser la base Supabase

Dans Supabase → SQL Editor, exécuter dans l'ordre :

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_production_features.sql`
3. `supabase/migrations/003_roles_matrix.sql` (matrice définitive des rôles)

La seconde migration ajoute le bootstrap multi-fermes, les vues de stock et de rentabilité, l'audit et le bucket privé `farm-documents` avec ses règles d'accès.

Dans Authentication → Users, créer le premier utilisateur administrateur (e-mail et mot de passe). Il pourra ensuite se connecter à l'application, ouvrir **Fermes** et créer `KS Ferme intégrée`. Cette création appelle `create_farm_with_owner` qui attribue automatiquement le rôle `owner`.

Pour ajouter un utilisateur : créer d'abord son compte dans Supabase Auth, puis ouvrir **Utilisateurs & rôles** et renseigner son UUID et son rôle dans la ferme. Les rôles disponibles sont `owner`, `farm_manager`, `agent`, `accountant`, `viewer`. L'UUID se trouve dans Authentication → Users. Les règles RLS de PostgreSQL restent l'autorité finale d'accès.

### Matrice des rôles (migration 003 + `src/lib/permissions.ts`)

| Fonctionnalité | Owner | Responsable (`farm_manager`) | Agent | Comptable (`accountant`) | Viewer |
|---|---|---|---|---|---|
| Consulter | Oui | Oui | Oui (hors finance) | Oui | Oui |
| Ajouter / modifier | Oui | Oui (hors finance) | Saisies terrain : suivi quotidien, aliments, santé, ponte | Fournisseurs, clients, ventes, trésorerie, investissements | Non |
| Supprimer | Oui | Non | Non | Non | Non |
| Gestion financière | Oui | Lecture | Non | Oui | Lecture |
| Utilisateurs & rôles | Oui | Non | Non | Non | Non |
| Exports et rapports | Oui | Oui | Limité (modules consultables, pas de rentabilité) | Oui | Oui |

L'interface masque les menus et boutons non autorisés ; la base refuse de toute façon les opérations interdites. Le rôle affiché est celui de l'exploitation sélectionnée en haut de page.

## Stockage des justificatifs

Le bucket privé `farm-documents` est créé par la migration. Les fichiers sont rangés sous un préfixe égal à l'UUID de la ferme. L'interface ajoute le justificatif à une transaction de trésorerie. Les règles du bucket limitent les opérations aux membres autorisés de la ferme.

## Déploiement Vercel

1. Créer un dépôt Git privé et y pousser le contenu de `ksavicogest/`.
2. Dans Vercel, importer ce dépôt et conserver les paramètres Next.js par défaut.
3. Ajouter `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` dans les variables d'environnement Preview et Production.
4. Déployer.
5. Dans Supabase → Authentication → URL Configuration, définir l'URL de production Vercel comme Site URL et ajouter les URL locales/Preview nécessaires dans Redirect URLs.
6. Vérifier la connexion, la création de ferme, les rôles, les politiques RLS, les uploads Storage et l'isolation des données entre deux fermes/utilisateurs avant toute saisie réelle.

## Limites à connaître avant production

Cette version est une base applicative enrichie et fonctionnelle pour les opérations CRUD, avec les vues et protections décrites ci-dessus. Elle n'est pas une solution comptable certifiée ni un logiciel vétérinaire. Les rappels sanitaires sont actuellement visibles dans le tableau de bord (fenêtre de 7 jours), sans envoi automatique d'e-mail/SMS. Les exports sont CSV et impression PDF via le navigateur ; aucun export XLSX natif n'est inclus. Les justificatifs sont téléversés dans le stockage privé ; une interface dédiée de consultation/téléchargement des fichiers peut encore être ajoutée. Les rapports financiers ne constituent pas une comptabilité complète : ils agrègent les ventes et transactions explicitement rattachées à un cycle. Les coûts indirects, amortissements, valorisation de stocks et rapprochements de paiements doivent être traités avant un usage comptable officiel.

La compilation de production doit être exécutée dans un environnement disposant des dépendances npm. L'installation des dépendances n'a pas pu être terminée dans l'environnement de génération hors connexion ; le build final doit donc être validé après `npm install` sur votre poste ou dans Vercel.
