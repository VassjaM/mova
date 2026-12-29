import { getStat } from './stats.ts'
import type { ConditionOp, Conditions } from './types.ts'

/** First failing condition as text ("totalWorkouts gte 10"), or null when all hold (spec 09 §4.1). */
export function failedCondition(conditions: Conditions | undefined, stats: unknown): string | null {
  if (!conditions) return null
  for (const [path, ops] of Object.entries(conditions)) {
    const value = getStat(stats, path)
    for (const [op, expected] of Object.entries(ops) as [ConditionOp, number | boolean | string][]) {
      if (!holds(op, value, expected)) return `${path} ${op} ${String(expected)}`
    }
  }
  return null
}

function holds(op: ConditionOp, value: unknown, expected: number | boolean | string): boolean {
  // A null or missing path makes every op false except exists: false
  if (op === 'exists') return (value !== null) === expected
  if (value === null) return false
  switch (op) {
    case 'eq':
      return value === expected
    case 'gte':
      return typeof value === 'number' && typeof expected === 'number' && value >= expected
    case 'gt':
      return typeof value === 'number' && typeof expected === 'number' && value > expected
    case 'lte':
      return typeof value === 'number' && typeof expected === 'number' && value <= expected
    case 'lt':
      return typeof value === 'number' && typeof expected === 'number' && value < expected
  }
}
