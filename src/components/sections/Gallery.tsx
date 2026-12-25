import { AnimatePresence, LayoutGroup, motion, useMotionValueEvent, useTransform } from 'motion/react'
import { ChevronRight, Play } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Lightbox } from '@/components/ui/Lightbox'
import { LogoScene } from '@/components/ui/LogoScene'
import { EASE } from '@/lib/animation'
import { filtresGalerie, galerie, type FiltreGalerie, type VideoGalerie } from '@/content/videos'
import { useProgressionSection } from '@/hooks/useProgressionSection'
import { cn } from '@/lib/cn'
import { arreter, lire, preparerVideoMuette } from '@/lib/media'
import { useZoneEtapes } from '@/lib/defileur'
import { hautDansDocument } from '@/lib/steps'

/** Temps laissé pour découvrir la galerie avant que le cran suivant ne l'efface (ms). */
const PAUSE_ARRIVEE = 900
/** Nombre de vignettes affichées pour un filtre. */
const VIGNETTES = 5

/**
 * Largeur d'affichage réelle des petites vignettes, annoncée au navigateur
 * (`sizes`) pour qu'il choisisse la bonne affiche.
 *
 * Les vignettes sont presque carrées, les affiches en 16:9. En `object-cover`,
 * l'image prend la hauteur de la vignette et déborde sur les côtés : sa largeur
 * affichée vaut la hauteur × 16/9, bien plus que la largeur de la vignette.
 * Valeurs relevées sur la mise en page, de 360 à 2560 px de large : 61 à 80vw
 * sur téléphone, environ 49vw sur tablette, 24 à 33vw sur ordinateur.
 *
 * C'est la principale cause mesurée du flou signalé : sur un écran à haute
 * densité (tous les téléphones récents, les écrans Retina), la vignette de
 * 520 px était agrandie 1,7 à 2 fois par le navigateur. Avec cette annonce, il
 * prend l'affiche de 960 px dès que l'écran en a besoin, et garde la petite
 * sur les écrans classiques, où elle suffit.
 */
const TAILLES_PETITE_VIGNETTE = '(min-width: 1024px) 32vw, (min-width: 768px) 50vw, 78vw'

const nombreParCategorie = galerie.reduce<Record<string, number>>((total, video) => {
  total[video.categorie] = (total[video.categorie] ?? 0) + 1
  return total
}, {})

type VignetteProps = {
  video: VideoGalerie
  grande: boolean
  onOuvrir: () => void
}

/**
 * Vignette vidéo : affiche nette, vidéo seulement quand on la survole
 * vraiment à la souris (ou qu'on y arrive au clavier).
 *
 * - Le survol démarre au premier mouvement de souris sur la vignette, pas à
 *   l'entrée : quand la galerie arrive sous un curseur immobile, le navigateur
 *   signale une entrée, et la vidéo démarrerait toute seule à l'arrivée.
 * - Les petites vignettes lisent l'aperçu de 6 s (520 px de large). La grande
 *   lit la vidéo elle-même : l'aperçu, agrandi à sa taille, paraîtrait flou à
 *   côté de son affiche de 960 px.
 * - Les petites vignettes proposent deux affiches, 520 et 960 px (au moins :
 *   voir scripts/encoder-video.sh) ; le navigateur prend celle qu'il faut
 *   pour l'écran (voir TAILLES_PETITE_VIGNETTE). La grande a toujours besoin
 *   de la plus grande.
 */
function Vignette({ video, grande, onOuvrir }: VignetteProps) {
  const apercu = useRef<HTMLVideoElement>(null)
  const [enLecture, setEnLecture] = useState(false)

  useEffect(() => {
    if (apercu.current) preparerVideoMuette(apercu.current)
  }, [])

  useEffect(() => {
    const element = apercu.current
    if (!element) return
    if (enLecture) lire(element)
    else arreter(element)
  }, [enLecture])

  return (
    <button
      type="button"
      onClick={onOuvrir}
      onPointerMove={(evenement) => {
        if (evenement.pointerType === 'mouse' && !enLecture) setEnLecture(true)
      }}
      onPointerLeave={() => setEnLecture(false)}
      onFocus={(evenement) => {
        if (evenement.currentTarget.matches(':focus-visible')) setEnLecture(true)
      }}
      onBlur={() => setEnLecture(false)}
      aria-label={`Lire la vidéo : ${video.titre}`}
      className="group relative h-full w-full overflow-hidden rounded-[1.4rem] text-left lg:rounded-[1.8rem]"
    >
      <img
        src={grande ? video.affiche : video.afficheReduite}
        srcSet={grande ? undefined : `${video.afficheReduite} 520w, ${video.affiche} 960w`}
        sizes={grande ? undefined : TAILLES_PETITE_VIGNETTE}
        alt={`${video.titre}, à Glorious Hall (Douala)`}
        loading="lazy"
        decoding="async"
        className={cn(
          'absolute inset-0 h-full w-full object-cover transition-transform duration-[1.2s] ease-(--ease-lux)',
          enLecture && 'scale-110',
        )}
      />
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- aperçu muet joué au survol, sans paroles */}
      <video
        ref={apercu}
        src={grande ? `${video.src}#t=${video.debut}` : video.apercu}
        loop
        playsInline
        preload="none"
        className={cn(
          'absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-700 ease-(--ease-lux)',
          enLecture ? 'scale-110 opacity-100' : 'opacity-0',
        )}
      />
      <span className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-80 transition-opacity duration-500 group-hover:opacity-100" />
      <span className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/35 text-white opacity-0 backdrop-blur-sm transition duration-500 group-hover:opacity-100 lg:h-11 lg:w-11">
        <Play className="ml-0.5 h-4 w-4 fill-current" />
      </span>
      <span
        className={cn(
          'absolute bottom-0 left-0 rounded-[0_999px_999px_0] bg-gradient-to-r from-black/30 via-black/15 to-black/0 text-white backdrop-blur-md backdrop-saturate-150 transition-transform duration-500 ease-(--ease-lux) group-hover:-translate-y-1',
          grande ? 'px-[7%] pt-[3.5%] pb-[5%] lg:min-w-[55%]' : 'px-4 pt-2 pb-2.5 lg:min-w-[62%]',
        )}
      >
        <span
          className={cn(
            'block font-bold tracking-[0.1em]',
            grande ? 'text-[clamp(1.1rem,2vw,1.9rem)]' : 'text-[clamp(0.78rem,1.1vw,1.05rem)]',
          )}
        >
          {video.categorie}
        </span>{' '}
        <span
          className={cn(
            'flex items-center gap-1 tracking-[0.08em]',
            grande ? 'text-[clamp(0.75rem,1.15vw,1.1rem)]' : 'text-[clamp(0.62rem,0.85vw,0.8rem)]',
          )}
        >
          {nombreParCategorie[video.categorie]} VIDÉOS
          <ChevronRight className="h-[1.1em] w-[1.1em] transition-transform duration-300 group-hover:translate-x-1" />
        </span>
      </span>
    </button>
  )
}

/**
 * Galerie épinglée, en trois crans :
 * 1. arrivée : la galerie remplit l'écran, nette et immobile (ses apparitions
 *    sont terminées avant la fin du cran, aucune vidéo ne démarre seule) ;
 *    rien ne bouge avant un nouveau geste, et la fin du geste d'arrivée ne
 *    compte pas (voir `pause` dans src/lib/steps.ts) ;
 * 2. le contenu s'efface et laisse le logo animé seul à l'écran ;
 * 3. on passe à la section suivante.
 *
 * Le contenu s'efface en fondu et en glissant vers le haut, sans flou. Un
 * filtre `blur()` sur ce bloc plein écran (titre, filtres, cinq images et
 * leurs vidéos) avait trois défauts : il rendait la galerie floue dès qu'on
 * commençait à la quitter, d'où l'impression d'une section jamais nette ; il
 * restait posé au repos sous la forme `blur(0px)`, que les navigateurs
 * traitent encore comme un filtre (calque à part, que Safari peut adoucir) ;
 * et il coûtait cher à chaque image de l'animation sur les téléphones
 * modestes.
 */
export function Gallery() {
  const ref = useRef<HTMLElement>(null)
  const [filtre, setFiltre] = useState<FiltreGalerie>('Tous')
  const [ouverte, setOuverte] = useState<number | null>(null)
  const [fondSeul, setFondSeul] = useState(false)

  useZoneEtapes({
    id: 'galerie',
    arrets: () => {
      const section = ref.current
      if (!section) return []
      const haut = hautDansDocument(section)
      const suivante = section.nextElementSibling
      return [
        { y: haut, pause: PAUSE_ARRIVEE },
        { y: haut + section.offsetHeight - window.innerHeight },
        ...(suivante ? [{ y: hautDansDocument(suivante) }] : []),
      ]
    },
  })

  const scrollYProgress = useProgressionSection(ref, ['start start', 'end end'])
  const approche = useProgressionSection(ref, ['start end', 'start start'])
  const arrondi = useTransform(approche, [0.7, 1], ['9rem', '0rem'])
  const opaciteContenu = useTransform(scrollYProgress, [0.1, 0.6], [1, 0])
  const decalageContenu = useTransform(scrollYProgress, [0.1, 0.6], [0, -60])
  const clicsContenu = useTransform(scrollYProgress, (p) => (p > 0.35 ? 'none' : 'auto'))
  const voile = useTransform(scrollYProgress, [0.1, 0.7], [0.72, 0])
  const echelleFond = useTransform(scrollYProgress, [0, 1], [1.06, 1])

  // Le logo se révèle quand le contenu s'efface, et se rejoue à chaque passage.
  useMotionValueEvent(scrollYProgress, 'change', (progression) => {
    setFondSeul((avant) => (progression > 0.55 ? true : progression < 0.2 ? false : avant))
  })

  const videos = useMemo(
    () => (filtre === 'Tous' ? galerie : galerie.filter((video) => video.categorie === filtre)),
    [filtre],
  )
  const vignettes = videos.slice(0, VIGNETTES)

  return (
    <section
      id="galerie"
      ref={ref}
      data-theme="sombre"
      aria-labelledby="galerie-titre"
      className="relative bg-cream"
      style={{ height: '200svh' }}
    >
      <motion.div
        style={{ borderTopLeftRadius: arrondi, borderTopRightRadius: arrondi }}
        className="sticky top-0 h-[100svh] overflow-hidden bg-black"
      >
        {/* Fond : logo animé */}
        <motion.div style={{ scale: echelleFond }} className="absolute inset-0">
          <LogoScene actif={fondSeul} />
          <motion.div aria-hidden="true" style={{ opacity: voile }} className="absolute inset-0 bg-black" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgb(0_0_0/0.7)_100%)]" />
        </motion.div>

        {/* Contenu : remplit l'écran sous l'en-tête */}
        <motion.div
          style={{ opacity: opaciteContenu, y: decalageContenu, pointerEvents: clicsContenu }}
          className="relative flex h-full flex-col page-x pt-[calc(var(--header-h)+0.25rem)] pb-[max(1.25rem,3svh)]"
        >
          <div className="lg:pl-[10vw]">
            <motion.span
              data-reveal
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, ease: EASE }}
              className="eyebrow !text-gold-300 normal-case"
            >
              Galerie
            </motion.span>
            <motion.h2
              id="galerie-titre"
              data-reveal
              initial={{ opacity: 0, y: 30, filter: 'blur(8px)' }}
              // Le flou d'entrée est retiré une fois l'apparition finie : un
              // `blur(0px)` laissé en place garde le titre dans un calque filtré.
              whileInView={{ opacity: 1, y: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
              viewport={{ once: true }}
              transition={{ duration: 0.75, delay: 0.05, ease: EASE }}
              className="mt-2 text-[clamp(1.55rem,min(2.9vw,5svh),2.9rem)] font-bold tracking-[0.03em] text-white lg:pl-[1.5vw]"
            >
              Nos dernières <span className="text-gold-300">réalisations.</span>
            </motion.h2>
          </div>

          <div
            role="tablist"
            aria-label="Filtrer la galerie"
            data-lenis-prevent-horizontal
            className="mt-[clamp(1rem,2.4svh,1.6rem)] flex shrink-0 [scrollbar-width:none] gap-2.5 overflow-x-auto pb-1 sm:gap-4 lg:gap-[2.9vw]"
          >
            {filtresGalerie.map((nom, rang) => (
              <motion.button
                key={nom}
                type="button"
                role="tab"
                aria-selected={filtre === nom}
                data-reveal
                onClick={() => setFiltre(nom)}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.55, delay: 0.1 + rang * 0.05, ease: EASE }}
                className={cn(
                  'relative shrink-0 rounded-full border-2 px-5 py-1.5 text-sm transition-colors duration-300 lg:min-w-[13vw] lg:py-[0.55vw] lg:text-[clamp(0.85rem,1.2vw,1.1rem)]',
                  nom === 'Tous' && 'lg:min-w-[6.5vw]',
                  filtre === nom
                    ? 'border-white text-ink'
                    : 'border-gold-300/80 text-white hover:border-gold-300 hover:text-gold-300',
                )}
              >
                {filtre === nom && (
                  <motion.span
                    layoutId="pastille-filtre"
                    className="absolute inset-0 rounded-full bg-white"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  />
                )}
                <span className="relative">{nom}</span>
              </motion.button>
            ))}
          </div>

          <LayoutGroup>
            <motion.ul
              layout
              className="mt-[clamp(1rem,3svh,2rem)] grid min-h-0 flex-1 grid-cols-2 grid-rows-[1.25fr_1fr_1fr] gap-2.5 sm:gap-4 lg:grid-cols-[1.97fr_1fr_1fr] lg:grid-rows-2 lg:gap-[2.6vw]"
            >
              <AnimatePresence mode="popLayout">
                {vignettes.map((video, rang) => (
                  <motion.li
                    layout
                    key={video.slug}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.6, ease: EASE }}
                    className={cn('min-h-0', rang === 0 && 'col-span-2 lg:col-span-1 lg:row-span-2')}
                  >
                    <Vignette video={video} grande={rang === 0} onOuvrir={() => setOuverte(videos.indexOf(video))} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          </LayoutGroup>
        </motion.div>
      </motion.div>
      <Lightbox videos={videos} index={ouverte} onChange={setOuverte} />
    </section>
  )
}
