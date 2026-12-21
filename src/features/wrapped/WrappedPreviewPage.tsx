import { useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router'
import { loadWrappedConfig } from './engine/config'
import { buildStory } from './engine/story'
import { WrappedPlayer } from './WrappedPlayer'

/** Unlisted preview with fake data only (spec 09 §6.6). Never calls Supabase. */
export default function WrappedPreviewPage() {
  const navigate = useNavigate()
  const { config, themes, fixtures } = loadWrappedConfig()
  const persona = fixtures.find((f) => f.id === 'regular') ?? fixtures[0]
  const story = useMemo(
    () => buildStory(config, themes, persona.stats, `fixture:${persona.id}:${persona.stats.year}`, { name: persona.name }),
    [config, themes, persona],
  )
  const close = useCallback(() => navigate('/', { replace: true }), [navigate])
  return <WrappedPlayer story={story} avatarName={persona.username} onClose={close} />
}
