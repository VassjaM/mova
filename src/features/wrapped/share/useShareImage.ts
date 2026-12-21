import { useCallback, useEffect, useState } from 'react'
import { useFlash } from '../../../lib/useFlash'
import type { ResolvedSlide, ThemeDef } from '../engine/types'
import { renderShareImage } from './render'
import { shareOrSave, toFile } from './shareFile'

interface Options {
  enabled: boolean
  slide: ResolvedSlide
  theme: ThemeDef
  year: number
  /** The slide's entrance has ended: only then the image is prepared (never during a running entrance). */
  settledId: string | null
  /** Preview page: the image carries a PREVIEW line. */
  preview?: boolean
}

/**
 * Share-as-image state for the open player (spec 09 §6.7). Images are prepared in memory once a slide
 * has settled, so the tap can call the share API synchronously. Nothing is stored anywhere.
 */
export function useShareImage({ enabled, slide, theme, year, settledId, preview = false }: Options) {
  const [files, setFiles] = useState<Record<string, File>>({})
  const [failed, setFailed] = useState<Record<string, true>>({})
  const [wantedId, setWantedId] = useState<string | null>(null)
  const [saved, flashSaved] = useFlash()
  const [errorShown, flashError] = useFlash()
  const [savedNote, setSavedNote] = useState('')

  const id = slide.id
  const file = files[id]
  const hasFailed = Boolean(failed[id])

  useEffect(() => {
    if (!enabled || settledId !== id || file || hasFailed) return
    let cancelled = false
    renderShareImage(slide, theme, year, preview).then(
      (blob) => {
        if (cancelled) return
        setFiles((current) => ({ ...current, [id]: toFile(blob, year, id) }))
      },
      () => {
        if (cancelled) return
        setFailed((current) => ({ ...current, [id]: true }))
        flashError()
      },
    )
    return () => {
      cancelled = true
    }
  }, [enabled, settledId, id, file, hasFailed, slide, theme, year, preview, flashError])

  // A tap that came before the image was ready: announce it, the next tap shares
  const armed = wantedId === id && Boolean(file)

  const loading = wantedId === id && !file && !hasFailed

  const onShare = useCallback(() => {
    if (hasFailed) {
      flashError()
      return
    }
    if (!file) {
      setWantedId(id)
      return
    }
    setWantedId(null)
    // Synchronous inside the tap: no await before the share call
    void shareOrSave(file, year).then((result) => {
      if (result === 'saved') {
        flashSaved()
        setSavedNote('Image saved')
      }
    })
  }, [file, hasFailed, id, year, flashSaved, flashError])

  const announcement = armed ? 'Image ready' : saved ? savedNote : ''
  return { onShare, loading, armed, saved, errorShown, announcement }
}
