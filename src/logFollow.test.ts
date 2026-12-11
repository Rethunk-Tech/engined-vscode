import { describe, expect, test } from 'bun:test'
import { followLogStream, openEngineLogsFollow } from './logFollow.ts'

function sseBody(frames: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(frames)
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes)
      controller.close()
    },
  })
}

function hangingAfter(first: string): {
  stream: ReadableStream<Uint8Array>
  cancelled: () => boolean
} {
  let cancelled = false
  const bytes = new TextEncoder().encode(first)
  return {
    cancelled: () => cancelled,
    stream: new ReadableStream({
      start(controller) {
        controller.enqueue(bytes)
      },
      cancel() {
        cancelled = true
      },
    }),
  }
}

describe('followLogStream', () => {
  test('emits line-event text and stops at exit', async () => {
    const written: string[] = []
    await followLogStream({
      stream: sseBody(
        [
          'event: line',
          'data: {"stream":"stdout","line":"a"}',
          '',
          'event: line',
          'data: {"stream":"stderr","line":"b"}',
          '',
          'event: exit',
          'data: {"exitCode":0}',
          '',
          '',
        ].join('\n'),
      ),
      onLines: (lines) => {
        written.push(...lines)
      },
      signal: new AbortController().signal,
    })
    expect(written).toEqual(['a', 'b'])
  })

  test('abort cancels the stream and emits no further lines', async () => {
    const ac = new AbortController()
    const hanging = hangingAfter('event: line\ndata: {"stream":"stdout","line":"a"}\n\n')
    const written: string[] = []
    const done = followLogStream({
      stream: hanging.stream,
      onLines: (lines) => {
        written.push(...lines)
        ac.abort()
      },
      signal: ac.signal,
    })
    await done
    expect(written).toEqual(['a'])
    expect(hanging.cancelled()).toBe(true)
  })

  test('openEngineLogsFollow requests follow=true and the tail', async () => {
    let href = ''
    const server = Bun.serve({
      port: 0,
      fetch(req) {
        href = new URL(req.url).pathname + new URL(req.url).search
        return new Response('event: exit\ndata: {}\n\n', {
          headers: { 'content-type': 'text/event-stream' },
        })
      },
    })
    try {
      const stream = await openEngineLogsFollow(
        `http://127.0.0.1:${server.port}`,
        'a/b',
        10,
        new AbortController().signal,
      )
      await stream.cancel()
      expect(href).toBe(`/engined/v1/engines/${encodeURIComponent('a/b')}/logs?follow=true&tail=10`)
    } finally {
      server.stop(true)
    }
  })
})
