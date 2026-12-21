/** Share or download a prepared PNG (spec 09 §6.7). No await before `navigator.share`: iOS needs the tap's activation. */

export function shareFileName(year: number, slideId: string): string {
  return `mova-wrapped-${year}-${slideId}.png`
}

export function toFile(blob: Blob, year: number, slideId: string): File {
  return new File([blob], shareFileName(year, slideId), { type: 'image/png' })
}

export type ShareResult = 'shared' | 'cancelled' | 'saved'

/** Call synchronously inside the tap handler. */
export function shareOrSave(file: File, year: number): Promise<ShareResult> {
  const data = { files: [file], title: `MOVA Wrapped ${year}` }
  if (navigator.canShare?.(data)) {
    return navigator.share(data).then(
      (): ShareResult => 'shared',
      (error: unknown) => {
        // Closing the sheet is not an error
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
        download(file)
        return 'saved'
      },
    )
  }
  download(file)
  return Promise.resolve('saved')
}

function download(file: File): void {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  // Revoked right afterwards: nothing is kept
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
