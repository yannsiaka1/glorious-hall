import { AnimatePresence, motion } from 'motion/react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import type { VideoGalerie } from '@/content/videos'
import { EASE } from '@/lib/animation'
import { useDefileur } from '@/lib/defileur'

type Props = {
  videos: VideoGalerie[]
  /** Vidéo ouverte, ou `null` quand la visionneuse est fermée. */
  index: number | null
  onChange: (index: number | null) => void
}

type FenetreProps = {
  videos: VideoGalerie[]
  index: number
  onChange: (index: number | null) => void
}

/**
 * Après l'ouverture, temps pendant lequel un clic sur le fond ne ferme pas la
 * fenêtre (ms) : la durée de son apparition (0,5 s pour la vidéo).
 *
 * Sur ordinateur, beaucoup de visiteurs double-cliquent sur une vignette,
 * comme sur un fichier vidéo. Le premier clic ouvre la fenêtre ; le second
 * arrivait sur le fond sombre, qui la refermait aussitôt : la vidéo semblait
 * ne jamais s'ouvrir.
 */
const DELAI_AVANT_FERMETURE_PAR_LE_FOND = 500

/**
 * Fenêtre modale native (`<dialog>` ouvert avec showModal) : le navigateur
 * garde le focus à l'intérieur, rend le reste de la page inerte et gère la
 * touche Échap. Elle reste montée pendant l'animation de sortie.
 */
function Fenetre({ videos, index, onChange }: FenetreProps) {
  const defileur = useDefileur()
  const fenetre = useRef<HTMLDialogElement>(null)
  const fermerRef = useRef(() => onChange(null))
  const video = videos[index]
  // Vidéo qui a de quoi jouer. Tant que ce n'est pas celle affichée (ouverture,
  // vidéo suivante, coupure du réseau), un indicateur de chargement s'affiche :
  // une vidéo de galerie pèse jusqu'à 10 Mo, et sur une connexion lente
  // l'affiche restait figée sans dire que la lecture arrivait.
  const [prete, setPrete] = useState<string | null>(null)
  const enAttente = video !== undefined && prete !== video.slug

  useEffect(() => {
    fermerRef.current = () => onChange(null)
  })

  useEffect(() => {
    const dialogue = fenetre.current
    if (!dialogue) return
    const focusPrecedent = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const ouverteA = performance.now()
    let appuiSurLeFond = false

    // Un clic sur le fond (le dialogue lui-même, hors de son contenu) ferme la
    // fenêtre ; au clavier, Échap fait de même (événement « cancel »). Seul un
    // clic voulu compte :
    // - l'appui et le relâchement ont lieu tous deux sur le fond : une barre
    //   de lecture tirée puis relâchée hors de la vidéo ne ferme rien ;
    // - ce n'est pas le second clic d'un double-clic (`detail` > 1) ;
    // - l'apparition de la fenêtre est terminée (voir le délai plus haut).
    const surAppui = (evenement: PointerEvent) => {
      appuiSurLeFond = evenement.target === dialogue
    }
    const surClicFond = (evenement: MouseEvent) => {
      const voulu =
        appuiSurLeFond &&
        evenement.target === dialogue &&
        evenement.detail <= 1 &&
        performance.now() - ouverteA > DELAI_AVANT_FERMETURE_PAR_LE_FOND
      appuiSurLeFond = false
      if (voulu) fermerRef.current()
    }
    dialogue.addEventListener('pointerdown', surAppui)
    dialogue.addEventListener('click', surClicFond)
    dialogue.showModal()
    defileur.bloquer()
    return () => {
      dialogue.removeEventListener('pointerdown', surAppui)
      dialogue.removeEventListener('click', surClicFond)
      dialogue.close()
      defileur.debloquer()
      focusPrecedent?.focus()
    }
  }, [defileur])

  useEffect(() => {
    const surTouche = (evenement: KeyboardEvent) => {
      if (evenement.key === 'ArrowRight') onChange((index + 1) % videos.length)
      if (evenement.key === 'ArrowLeft') onChange((index - 1 + videos.length) % videos.length)
    }
    window.addEventListener('keydown', surTouche)
    return () => window.removeEventListener('keydown', surTouche)
  }, [index, videos.length, onChange])

  // Échap : on laisse l'animation de sortie se jouer au lieu de fermer net.
  const surAnnulation = (evenement: SyntheticEvent) => {
    evenement.preventDefault()
    onChange(null)
  }

  const changer = (pas: number) => () => onChange((index + pas + videos.length) % videos.length)

  if (!video) return null

  return (
    <dialog
      ref={fenetre}
      aria-label={`Vidéo : ${video.titre}`}
      onCancel={surAnnulation}
      className="m-0 h-dvh max-h-none w-dvw max-w-none bg-transparent p-0 backdrop:bg-black/92 backdrop:backdrop-blur-md"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
        className="pointer-events-none flex h-full flex-col items-center justify-center p-4"
      >
        {/* Même largeur que la vidéo : l'indicateur se centre sur elle, pas sur l'écran. */}
        <div className="relative grid w-full max-w-[min(92vw,1100px)] place-items-center">
          <AnimatePresence mode="wait">
            <motion.video
              key={video.slug}
              src={video.src}
              poster={video.affiche}
              controls
              autoPlay
              playsInline
              onPlaying={() => setPrete(video.slug)}
              onWaiting={() => setPrete(null)}
              onPause={() => setPrete(video.slug)}
              // Le navigateur cesse de charger sans lire : lecture avec le son
              // refusée sans geste (iPhone, Safari) ou chargement remis à plus
              // tard. L'affiche et le bouton lecture du navigateur prennent le
              // relais : l'indicateur ne doit pas tourner indéfiniment.
              onSuspend={(evenement) => {
                if (evenement.currentTarget.paused) setPrete(video.slug)
              }}
              // En cas d'erreur, les commandes du navigateur le disent.
              onError={() => setPrete(video.slug)}
              initial={{ opacity: 0, scale: 0.95, filter: 'blur(10px)' }}
              // Le flou d'ouverture est retiré une fois l'animation finie : une vidéo
              // sous filtre, même `blur(0px)`, perd la voie d'affichage directe du
              // navigateur, et Safari peut la rendre adoucie.
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}
              exit={{ opacity: 0, scale: 1.02 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="pointer-events-auto max-h-[78svh] w-full max-w-[min(92vw,1100px)] rounded-3xl bg-black shadow-2xl"
            />
          </AnimatePresence>
          {enAttente && (
            // N'apparaît qu'après 0,4 s : sur une bonne connexion, la vidéo démarre avant.
            <motion.output
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4, duration: 0.3 }}
              className="pointer-events-none absolute inset-0 grid place-items-center"
            >
              <span className="h-11 w-11 animate-spin rounded-full border-2 border-white/25 border-t-gold-300" />
              <span className="sr-only">Chargement de la vidéo…</span>
            </motion.output>
          )}
        </div>
        <p className="mt-5 text-center text-sm tracking-[0.06em] text-white/75">
          <span className="font-bold text-gold-300">{video.categorie}</span> · {video.titre} · {index + 1} /{' '}
          {videos.length}
        </p>
      </motion.div>

      <button
        type="button"
        onClick={() => onChange(null)}
        aria-label="Fermer la vidéo"
        className="absolute top-5 right-5 grid h-12 w-12 place-items-center rounded-full border border-white/30 text-white transition hover:rotate-90 hover:border-gold-300 hover:text-gold-300"
      >
        <X />
      </button>
      {videos.length > 1 && (
        <>
          <button
            type="button"
            onClick={changer(-1)}
            aria-label="Vidéo précédente"
            className="absolute top-1/2 left-3 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-gold-300 hover:text-ink sm:left-6"
          >
            <ChevronLeft />
          </button>
          <button
            type="button"
            onClick={changer(1)}
            aria-label="Vidéo suivante"
            className="absolute top-1/2 right-3 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 text-white transition hover:bg-gold-300 hover:text-ink sm:right-6"
          >
            <ChevronRight />
          </button>
        </>
      )}
    </dialog>
  )
}

/**
 * Visionneuse plein écran : vidéo entière avec le son.
 * Clavier : Échap ferme, flèches gauche / droite changent de vidéo.
 */
export function Lightbox({ videos, index, onChange }: Props) {
  return (
    <AnimatePresence>
      {index !== null && videos[index] && (
        <Fenetre key="visionneuse" videos={videos} index={index} onChange={onChange} />
      )}
    </AnimatePresence>
  )
}
