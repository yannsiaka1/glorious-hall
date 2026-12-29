/**
 * Avis affichés dans la section « Leurs avis ».
 *
 * La liste est vide tant qu'aucun client n'a donné d'avis : la section et le
 * lien « Avis » de la navigation (en-tête et pied de page) sont alors masqués.
 * Ils reviennent d'eux-mêmes dès qu'un avis est ajouté ici, sans rien changer
 * ailleurs.
 *
 * On n'ajoute que de vrais avis (Google, Facebook, WhatsApp), avec l'accord de
 * leurs auteurs. Le carrousel s'adapte à leur nombre. Un avis s'écrit ainsi :
 *
 *   {
 *     citation: 'Le texte de l’avis, tel que le client l’a écrit.',
 *     auteur: 'Prénom ou type d’événement',
 *     source: 'Avis Google, mois et année',
 *   },
 */
export type Avis = {
  citation: string
  auteur: string
  source: string
}

export const avis: Avis[] = []
