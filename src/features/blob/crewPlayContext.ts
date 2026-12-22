import { createContext } from 'react'
import type { CrewPlay } from './crewPlay'

/** Provided by the Crew panel only: blobs inside it take part in the crew hop (and later in play). Sheets and other panels have none. */
export const CrewPlayContext = createContext<CrewPlay | null>(null)
