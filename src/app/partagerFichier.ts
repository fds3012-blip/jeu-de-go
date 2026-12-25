// Partage d'un fichier (image, #364 ; plus beau coup, #760) : feuille native de l'appareil, sinon téléchargement.

export type Moyen = 'web_share' | 'copie' | 'manuel' | 'telechargement';

/** Partage natif d'un fichier quand l'appareil le sait ; sinon téléchargement. */
export async function partagerFichier(fichier: File, titre: string): Promise<Moyen | 'annule'> {
  if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: titre });
      return 'web_share';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'annule';
    }
  }
  const url = URL.createObjectURL(fichier);
  const a = document.createElement('a');
  a.href = url; a.download = fichier.name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'telechargement';
}
