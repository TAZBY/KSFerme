// Traduction en français des messages d'erreur renvoyés par Supabase / PostgreSQL.
const RULES: [RegExp, string][] = [
  [/invalid login credentials/i, 'E-mail ou mot de passe incorrect.'],
  [/email not confirmed/i, 'Adresse e-mail non confirmée. Vérifiez votre boîte de réception.'],
  [/too many requests|rate limit/i, 'Trop de tentatives. Patientez quelques minutes puis réessayez.'],
  [/jwt expired|refresh token|not authenticated|authentification requise/i, 'Votre session a expiré. Reconnectez-vous.'],
  [/row-level security|permission denied|not authorized|unauthorized/i, 'Votre rôle ne permet pas cette opération.'],
  [/duplicate key|unique constraint|already exists/i, 'Cet enregistrement existe déjà (doublon). Vérifiez la date, la période ou le nom saisis.'],
  [/violates foreign key/i, 'Opération impossible : cet élément est lié à d’autres données (cycle, aliment, client…).'],
  [/violates not-null|null value in column/i, 'Un champ obligatoire n’est pas renseigné.'],
  [/violates check constraint/i, 'Une valeur saisie n’est pas valide (par exemple une quantité ou un montant doit être supérieur à 0).'],
  [/invalid input syntax for type uuid/i, 'Sélectionnez un élément dans la liste (identifiant invalide).'],
  [/invalid input syntax for type (numeric|integer|bigint)/i, 'Un champ numérique contient une valeur invalide.'],
  [/invalid input syntax for type date|date\/time field value out of range/i, 'Une date saisie n’est pas valide.'],
  [/invalid input syntax for type boolean/i, 'Choisissez Oui ou Non.'],
  [/invalid input value for enum/i, 'Choisissez une valeur dans la liste proposée.'],
  [/value too long/i, 'Un texte saisi est trop long.'],
  [/numeric field overflow|out of range/i, 'Un nombre saisi est trop grand.'],
  [/payload too large|exceeded the maximum allowed size|file size/i, 'Fichier trop volumineux (10 Mo maximum).'],
  [/mime type|invalid file type/i, 'Type de fichier non accepté (PDF, JPG, PNG, CSV ou XLSX).'],
  [/failed to fetch|network|load failed/i, 'Connexion impossible au serveur. Vérifiez votre connexion internet.'],
  [/relation .* does not exist|could not find the table/i, 'Table introuvable : vérifiez que les migrations Supabase ont bien été exécutées.'],
]

export function frError(err: unknown, fallback = 'Une erreur est survenue.'): string {
  const msg =
    typeof err === 'string' ? err : (err as any)?.message ? String((err as any).message) : ''
  if (!msg) return fallback
  for (const [re, fr] of RULES) if (re.test(msg)) return fr
  return msg
}
