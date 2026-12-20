import { useScroll, useTransform, type MotionValue, type UseScrollOptions } from 'motion/react'
import type { RefObject } from 'react'

/**
 * Progression du défilement à travers une section, de 0 à 1, entre les deux
 * repères de `decalage` (même écriture que l'option `offset` de `useScroll`).
 *
 * Pourquoi ne pas utiliser `useScroll` directement : Motion confie au
 * navigateur (ViewTimeline) les opacités qui dépendent d'une telle
 * progression. Or le navigateur retire de la zone qu'il suit la marge
 * `scroll-padding-top` de la page, c'est-à-dire la hauteur de l'en-tête,
 * gardée pour que le clavier n'amène jamais un élément sous l'en-tête. Ces
 * opacités partaient donc 96 à 128 px trop tôt, alors que la logique des
 * sections (clics, pause des vidéos, logo de la galerie) suit le calcul de
 * Motion. En arrivant sur la galerie, son contenu était ainsi déjà estompé
 * de 3 à 16 % selon la hauteur de l'écran.
 *
 * Une transformation par fonction ne peut pas être confiée au navigateur : la
 * valeur renvoyée, et tout ce qui en dérive, reste calculée par Motion, au
 * même rythme que la logique.
 */
export function useProgressionSection(
  cible: RefObject<HTMLElement | null>,
  decalage: UseScrollOptions['offset'],
): MotionValue<number> {
  const { scrollYProgress } = useScroll({ target: cible, offset: decalage })
  return useTransform(scrollYProgress, (progression) => progression)
}
