import { Effect, Fiber, Schema } from 'effect'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import * as Command from '../command/index.js'
import { __htmlBuilder } from '../html/index.js'
import { defineMessageUnion } from '../message/index.js'
import {
  FrameScheduler,
  browserFrameScheduler,
} from '../render/frameScheduler.js'
import { afterCommit, afterPaint } from '../render/render.js'
import type * as Update from '../update/index.js'
import { provideBrowserScheduler } from './browserScheduler.js'
import { makeElement } from './makeElement.js'

const LABEL_ELEMENT_ID = 'frame-scheduler-label'
const FALLBACK_TIMEOUT_MS = 100
const STALLED_WAIT_MS = 160

const Message = defineMessageUnion({
  ClickedAdvance: {},
  CompletedProbe: {},
})
type Message = typeof Message.Type

const Model = Schema.Struct({ count: Schema.Number })
type Model = typeof Model.Type

const h = __htmlBuilder<Message>()

const createManualFrameScheduler = () => {
  const pending: Array<
    Readonly<{ callback: () => void; isCancelled: boolean }>
  > = []
  let cancelCount = 0

  const service: typeof FrameScheduler.Service = {
    scheduleFrame: callback => {
      const entry = { callback, isCancelled: false }
      pending.push(entry)
      return () => {
        if (!entry.isCancelled) {
          entry.isCancelled = true
          cancelCount += 1
        }
      }
    },
  }

  const pendingCount = (): number =>
    pending.filter(entry => !entry.isCancelled).length

  const flushNext = (): void => {
    while (pending.length > 0) {
      const entry = pending.shift()
      if (entry !== undefined && !entry.isCancelled) {
        entry.callback()
        return
      }
    }
    throw new Error('Expected a pending scheduled frame')
  }

  const readCancelCount = (): number => cancelCount

  return { service, pendingCount, flushNext, readCancelCount }
}

const flushMicrotasks = async (): Promise<void> => {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

const waitMs = (ms: number): Promise<void> =>
  new Promise(resolve => {
    setTimeout(resolve, ms)
  })

describe('FrameScheduler', () => {
  let container: HTMLElement
  let observedLabels: Array<string>

  const ProbeCommittedDom = Command.define('ProbeCommittedDom', {
    messages: [Message.CompletedProbe],
    execute: Effect.gen(function* () {
      yield* afterCommit
      const label = document.getElementById(LABEL_ELEMENT_ID)
      observedLabels.push(label?.textContent ?? '')
      return Message.CompletedProbe()
    }),
  })

  const update = (model: Model, message: Message) =>
    Message.match<Update.Return<Model, Message>>(message, {
      ClickedAdvance: () => ({
        model: { count: model.count + 1 },
        commands: [ProbeCommittedDom()],
      }),
      CompletedProbe: () => ({ model }),
    })

  beforeEach(() => {
    observedLabels = []
    container = document.createElement('div')
    container.id = 'app'
    document.body.appendChild(container)
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('commits via fallback and cancels the stalled frame when requestAnimationFrame never fires', async () => {
    const stalledCallbacks: Array<FrameRequestCallback> = []
    let nextRafId = 100
    const cancelledRafIds: Array<number> = []
    let renderCount = 0

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      stalledCallbacks.push(callback)
      nextRafId += 1
      return nextRafId
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => {
      cancelledRafIds.push(id)
    })

    const fiber = Effect.runFork(
      provideBrowserScheduler(
        makeElement({
          Model,
          init: () => ({ model: { count: 0 } }),
          update,
          view: model => {
            renderCount += 1
            return h.div(
              [],
              [
                h.button([h.OnClick(Message.ClickedAdvance())], ['advance']),
                h.div([h.Id(LABEL_ELEMENT_ID)], [String(model.count)]),
              ],
            )
          },
          container,
        }).start(),
      ),
    )

    try {
      await vi.waitFor(() => {
        expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('0')
      })
      const rendersAfterInit = renderCount

      const button = document.body.querySelector('button')
      if (button === null) {
        throw new Error('Expected a button')
      }
      button.click()

      await vi.waitFor(() => {
        expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('1')
        expect(observedLabels).toEqual(['1'])
      })

      expect(renderCount).toBe(rendersAfterInit + 1)
      expect(stalledCallbacks).toHaveLength(1)
      expect(cancelledRafIds).toEqual([101])

      // Invoking the stale rAF callback after fallback must not re-render.
      const staleCallback = stalledCallbacks.shift()
      staleCallback?.(performance.now())
      expect(renderCount).toBe(rendersAfterInit + 1)
    } finally {
      await Effect.runPromise(Fiber.interrupt(fiber))
    }
  })

  it('commits promptly on a macrotask without waiting on requestAnimationFrame when document is hidden', async () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const requestFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation(() => 1)
    let renderCount = 0

    const fiber = Effect.runFork(
      provideBrowserScheduler(
        makeElement({
          Model,
          init: () => ({ model: { count: 0 } }),
          update,
          view: model => {
            renderCount += 1
            return h.div(
              [],
              [
                h.button([h.OnClick(Message.ClickedAdvance())], ['advance']),
                h.div([h.Id(LABEL_ELEMENT_ID)], [String(model.count)]),
              ],
            )
          },
          container,
        }).start(),
      ),
    )

    try {
      await vi.waitFor(() => {
        expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('0')
      })
      const rendersAfterInit = renderCount

      const button = document.body.querySelector('button')
      if (button === null) {
        throw new Error('Expected a button')
      }

      // Two synchronous clicks coalesce into one macrotask DOM patch.
      button.click()
      button.click()

      await vi.waitFor(() => {
        expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('2')
        expect(observedLabels).toEqual(['2', '2'])
      })

      expect(requestFrameSpy).not.toHaveBeenCalled()
      expect(renderCount).toBe(rendersAfterInit + 1)
    } finally {
      await Effect.runPromise(Fiber.interrupt(fiber))
    }
  })

  it('runs once and cancels the fallback timer when requestAnimationFrame fires normally', async () => {
    const queuedFrames: Array<FrameRequestCallback> = []
    let nextRafId = 200
    const cancelledRafIds: Array<number> = []
    const fallbackTimerIds: Array<ReturnType<typeof setTimeout>> = []
    let renderCount = 0

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => {
      queuedFrames.push(callback)
      nextRafId += 1
      return nextRafId
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => {
      cancelledRafIds.push(id)
    })
    const originalSetTimeout = globalThis.setTimeout
    vi.spyOn(globalThis, 'setTimeout').mockImplementation((...args) => {
      const id = originalSetTimeout(...args)
      const [, delay] = args
      if (delay === FALLBACK_TIMEOUT_MS) {
        fallbackTimerIds.push(id)
      }
      return id
    })
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')

    const fiber = Effect.runFork(
      provideBrowserScheduler(
        makeElement({
          Model,
          init: () => ({ model: { count: 0 } }),
          update,
          view: model => {
            renderCount += 1
            return h.div(
              [],
              [
                h.button([h.OnClick(Message.ClickedAdvance())], ['advance']),
                h.div([h.Id(LABEL_ELEMENT_ID)], [String(model.count)]),
              ],
            )
          },
          container,
        }).start(),
      ),
    )

    try {
      await vi.waitFor(() => {
        expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('0')
      })
      const rendersAfterInit = renderCount
      fallbackTimerIds.length = 0
      clearTimeoutSpy.mockClear()

      const button = document.body.querySelector('button')
      if (button === null) {
        throw new Error('Expected a button')
      }
      button.click()
      await flushMicrotasks()

      expect(queuedFrames).toHaveLength(1)
      expect(fallbackTimerIds).toHaveLength(1)
      const fallbackTimerId = fallbackTimerIds.shift()
      const frame = queuedFrames.shift()
      frame?.(performance.now())

      await vi.waitFor(() => {
        expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('1')
        expect(observedLabels).toEqual(['1'])
      })

      expect(renderCount).toBe(rendersAfterInit + 1)
      expect(clearTimeoutSpy).toHaveBeenCalledWith(fallbackTimerId)
      expect(cancelledRafIds).toEqual([])

      // Waiting past the fallback window must produce zero duplicate renders.
      await waitMs(STALLED_WAIT_MS)
      expect(renderCount).toBe(rendersAfterInit + 1)
    } finally {
      await Effect.runPromise(Fiber.interrupt(fiber))
    }
  })

  it('cancels the pending animation frame and fallback timer when the runtime is disposed', async () => {
    let nextRafId = 300
    const cancelledRafIds: Array<number> = []
    const fallbackTimerIds: Array<ReturnType<typeof setTimeout>> = []
    let renderCount = 0

    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => {
      nextRafId += 1
      return nextRafId
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(id => {
      cancelledRafIds.push(id)
    })
    const originalSetTimeout = globalThis.setTimeout
    vi.spyOn(globalThis, 'setTimeout').mockImplementation((...args) => {
      const id = originalSetTimeout(...args)
      const [, delay] = args
      if (delay === FALLBACK_TIMEOUT_MS) {
        fallbackTimerIds.push(id)
      }
      return id
    })
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')

    const fiber = Effect.runFork(
      provideBrowserScheduler(
        makeElement({
          Model,
          init: () => ({ model: { count: 0 } }),
          update,
          view: model => {
            renderCount += 1
            return h.div(
              [],
              [
                h.button([h.OnClick(Message.ClickedAdvance())], ['advance']),
                h.div([h.Id(LABEL_ELEMENT_ID)], [String(model.count)]),
              ],
            )
          },
          container,
        }).start(),
      ),
    )

    await vi.waitFor(() => {
      expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('0')
    })
    const rendersAfterInit = renderCount
    fallbackTimerIds.length = 0
    clearTimeoutSpy.mockClear()

    const button = document.body.querySelector('button')
    if (button === null) {
      throw new Error('Expected a button')
    }
    button.click()

    expect(fallbackTimerIds).toHaveLength(1)
    const fallbackTimerId = fallbackTimerIds.shift()

    await Effect.runPromise(Fiber.interrupt(fiber))

    expect(cancelledRafIds).toEqual([301])
    expect(clearTimeoutSpy).toHaveBeenCalledWith(fallbackTimerId)

    await waitMs(STALLED_WAIT_MS)
    expect(renderCount).toBe(rendersAfterInit)
  })

  it('uses a provided FrameScheduler service for deterministic commits and Render helpers', async () => {
    const manualScheduler = createManualFrameScheduler()
    let renderCount = 0

    const fiber = Effect.runFork(
      provideBrowserScheduler(
        makeElement({
          Model,
          init: () => ({ model: { count: 0 } }),
          update,
          view: model => {
            renderCount += 1
            return h.div(
              [],
              [
                h.button([h.OnClick(Message.ClickedAdvance())], ['advance']),
                h.div([h.Id(LABEL_ELEMENT_ID)], [String(model.count)]),
              ],
            )
          },
          container,
        }).start(),
      ).pipe(Effect.provideService(FrameScheduler, manualScheduler.service)),
    )

    try {
      await vi.waitFor(() => {
        expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('0')
      })
      const rendersAfterInit = renderCount

      const button = document.body.querySelector('button')
      if (button === null) {
        throw new Error('Expected a button')
      }
      button.click()
      await flushMicrotasks()

      expect(manualScheduler.pendingCount()).toBe(1)
      expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('0')
      expect(observedLabels).toEqual([])

      manualScheduler.flushNext()

      await vi.waitFor(() => {
        expect(document.getElementById(LABEL_ELEMENT_ID)?.textContent).toBe('1')
        expect(observedLabels).toEqual(['1'])
      })
      expect(renderCount).toBe(rendersAfterInit + 1)
    } finally {
      await Effect.runPromise(Fiber.interrupt(fiber))
    }

    // Standalone afterPaint yields two scheduled frames and cancels on interrupt.
    const paintSteps: Array<string> = []
    const paintFiber = Effect.runFork(
      Effect.gen(function* () {
        yield* afterPaint
        paintSteps.push('painted')
      }).pipe(Effect.provideService(FrameScheduler, manualScheduler.service)),
    )

    expect(manualScheduler.pendingCount()).toBe(1)
    manualScheduler.flushNext()
    await vi.waitFor(() => {
      expect(manualScheduler.pendingCount()).toBe(1)
    })
    expect(paintSteps).toEqual([])

    manualScheduler.flushNext()
    await Effect.runPromise(Fiber.join(paintFiber))
    expect(paintSteps).toEqual(['painted'])

    const cancelsBeforeInterrupt = manualScheduler.readCancelCount()
    const interruptedFiber = Effect.runFork(
      afterCommit.pipe(
        Effect.provideService(FrameScheduler, manualScheduler.service),
      ),
    )
    expect(manualScheduler.pendingCount()).toBe(1)
    await Effect.runPromise(Fiber.interrupt(interruptedFiber))
    expect(manualScheduler.readCancelCount()).toBe(cancelsBeforeInterrupt + 1)
  })

  it('falls back to a cancellable macrotask when requestAnimationFrame is unavailable', async () => {
    vi.stubGlobal('requestAnimationFrame', undefined)

    let ranCount = 0
    const cancelPending = browserFrameScheduler.scheduleFrame(() => {
      ranCount += 1
    })
    cancelPending()
    cancelPending()

    await new Promise<void>(resolve => {
      browserFrameScheduler.scheduleFrame(() => {
        ranCount += 1
        resolve()
      })
    })

    expect(ranCount).toBe(1)
  })
})
