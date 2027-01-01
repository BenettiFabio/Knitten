import { z } from 'zod'
import { CIRCLE_STITCHES, GROUP_LIMIT, OWN, ROUND_LIMIT, type CircleGroup } from '../core/circle'
import { GAUGE_LIMIT, type Gauge } from '../core/gauge'
import type { Craft } from '../core/stitches'

/** What was last chosen in Cerchi. Stays on the device and belongs to no project. */
export interface CircleChoices {
  craft?: Craft
  /** Craft of the project that was open when `craft` was chosen: a different project starts from its own. */
  openedFrom?: Craft
  groups: Record<Craft, CircleGroup[]>
  /** Only when typed in by hand. */
  gauge: Partial<Record<Craft, Gauge>>
}

const DEFAULT_GROUPS: CircleChoices['groups'] = {
  knit: [{ stitch: 'stockinette', rounds: 10 }],
  crochet: [{ stitch: 'sc', rounds: 6 }],
}

const count = z.int().min(1).max(GAUGE_LIMIT)
const gauge = z.object({ stitches: count, rows: count }).optional().catch(undefined)
const craft = z.enum(['knit', 'crochet']).optional().catch(undefined)
const groups = (of: Craft) =>
  z
    .array(z.object({ stitch: z.enum([OWN, ...CIRCLE_STITCHES[of].map((s) => s.id)]), rounds: z.int().min(1).max(ROUND_LIMIT) }))
    .min(1)
    .max(GROUP_LIMIT)
    .refine((all) => all.reduce((sum, g) => sum + g.rounds, 0) <= ROUND_LIMIT)
    .catch(DEFAULT_GROUPS[of])

const schema = z.object({
  craft,
  openedFrom: craft,
  groups: z.object({ knit: groups('knit'), crochet: groups('crochet') }).catch(DEFAULT_GROUPS),
  gauge: z.object({ knit: gauge, crochet: gauge }).catch({}),
})

/** Untrusted: whatever does not make sense goes back to its default. */
export function parseCircleChoices(text: string | null): CircleChoices {
  let data: unknown
  try {
    data = JSON.parse(text ?? '')
  } catch {
    // Nothing saved yet, or damaged.
  }
  return schema.catch({ groups: DEFAULT_GROUPS, gauge: {} }).parse(data)
}

const KEY = 'circles'

export function readCircleChoices(): CircleChoices {
  try {
    return parseCircleChoices(localStorage.getItem(KEY))
  } catch {
    return parseCircleChoices(null)
  }
}

export function saveCircleChoices(choices: CircleChoices) {
  try {
    localStorage.setItem(KEY, JSON.stringify(choices))
  } catch {
    // Still used while the dialog is open.
  }
}
