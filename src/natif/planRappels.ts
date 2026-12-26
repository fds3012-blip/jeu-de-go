// Jours et heures des rappels posés sur le téléphone. Sans dépendance : testé seul.

/** Rappels posés d'avance. Un joueur parti plus de 14 jours n'en reçoit plus : il revient quand il veut. */
export const JOURS_POSES = 14;

/**
 * Les 14 prochains rappels, un par jour à `heure` (heure du téléphone, changements d'heure compris). Celui d'aujourd'hui
 * saute si l'heure est passée ou si le joueur a déjà joué (`fait`). `jour` : date locale (AAAA-MM-JJ), qui choisit le texte.
 */
export function prochainsRappels(maintenant: Date, heure: number, fait: boolean): { le: Date; jour: string }[] {
  const a = (i: number) => new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + i, heure);
  const debut = fait || a(0) <= maintenant ? 1 : 0;
  const deux = (n: number) => String(n).padStart(2, '0');
  return Array.from({ length: JOURS_POSES }, (_, i) => {
    const le = a(debut + i);
    return { le, jour: `${le.getFullYear()}-${deux(le.getMonth() + 1)}-${deux(le.getDate())}` };
  });
}
