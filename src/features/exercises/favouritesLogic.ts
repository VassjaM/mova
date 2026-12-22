/**
 * Pure part of the favourites queue (spec 13 §6.5.4, §11.1). The store and the network calls are in
 * favourites.ts; this file has no storage and no React so node can test it.
 */

/** Wishes not yet confirmed by the server: exercise id -> favourite on / off. */
export type FavouriteOps = Readonly<Record<string, boolean>>

/** Server state with the queued wishes on top (the wish always wins on screen). */
export function applyOps(serverIds: readonly string[], ops: FavouriteOps): Set<string> {
  const ids = new Set(serverIds)
  for (const [id, on] of Object.entries(ops)) {
    if (on) ids.add(id)
    else ids.delete(id)
  }
  return ids
}

/** A second tap on the same exercise overwrites the first: on-off-on sends one call. */
export const setOp = (ops: FavouriteOps, id: string, on: boolean): FavouriteOps => ({ ...ops, [id]: on })

/** Removes a sent wish, but only when it was not changed while the call ran. */
export function settleOp(ops: FavouriteOps, id: string, sent: boolean): FavouriteOps {
  if (ops[id] !== sent) return ops
  const { [id]: _done, ...rest } = ops
  return rest
}
