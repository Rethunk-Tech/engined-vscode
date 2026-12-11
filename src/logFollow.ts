/**
 * SSE reader for `GET /engined/v1/engines/:id/logs?follow=true&tail=N`: `line`
 * events (`{stream, line}`), then `exit`. No `vscode` import -- the Engines
 * view owns the output channel, abort, and visibility stop.
 */

import { openDoorSse } from './doorClient.ts'
import { flushSseRest, parseSseChunk } from './engineEvents.ts'

/** `GET .../logs?follow=true&tail=N` SSE body. */
export function openEngineLogsFollow(
  baseUrl: string,
  id: string,
  tail: number,
  signal: AbortSignal,
): Promise<ReadableStream<Uint8Array>> {
  return openDoorSse(
    `${baseUrl}/engined/v1/engines/${encodeURIComponent(id)}/logs?follow=true&tail=${tail}`,
    signal,
  )
}

function lineFromFrame(frame: { event: string; data: unknown }): string | undefined {
  if (frame.event !== 'line' || frame.data === null || typeof frame.data !== 'object') {
    return undefined
  }
  const { line } = frame.data as { line?: unknown }
  return typeof line === 'string' ? line : undefined
}

function isExit(frame: { event: string }): boolean {
  return frame.event === 'exit'
}

/** Reads a live logs SSE body until `exit`, abort, or the stream ends. */
export async function followLogStream(opts: {
  stream: ReadableStream<Uint8Array>
  onLines: (lines: readonly string[]) => void
  signal: AbortSignal
}): Promise<void> {
  const reader = opts.stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const onAbort = () => {
    reader.cancel().catch(() => undefined)
  }
  if (opts.signal.aborted) {
    await reader.cancel().catch(() => undefined)
    return
  }
  opts.signal.addEventListener('abort', onAbort, { once: true })
  const emit = (frames: readonly { event: string; data: unknown }[]): boolean => {
    const added: string[] = []
    for (const frame of frames) {
      if (isExit(frame)) {
        if (added.length > 0) {
          opts.onLines(added)
        }
        return true
      }
      const line = lineFromFrame(frame)
      if (line !== undefined) {
        added.push(line)
      }
    }
    if (added.length > 0) {
      opts.onLines(added)
    }
    return false
  }
  try {
    try {
      for (let r = await reader.read(); !r.done; r = await reader.read()) {
        if (opts.signal.aborted) {
          return
        }
        buffer += decoder.decode(r.value, { stream: true })
        const parsed = parseSseChunk(buffer)
        buffer = parsed.rest
        if (emit(parsed.frames)) {
          return
        }
      }
      if (opts.signal.aborted) {
        return
      }
      buffer += decoder.decode()
      emit(flushSseRest(buffer).frames)
    } catch (error) {
      if (opts.signal.aborted) {
        return
      }
      throw error
    }
  } finally {
    opts.signal.removeEventListener('abort', onAbort)
    try {
      reader.releaseLock()
    } catch {
      // Already cancelled.
    }
  }
}
