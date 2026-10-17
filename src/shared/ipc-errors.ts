export function cleanIpcError(err: unknown): string {
  let message: string
  if (err instanceof Error) message = err.message
  else if (
    typeof err === 'object' &&
    err !== null &&
    typeof (err as { message?: unknown }).message === 'string'
  )
    message = (err as { message: string }).message
  else message = String(err)
  return message.replace(/^Error invoking remote method '[^']+': (?:\w*Error: )?/, '')
}
