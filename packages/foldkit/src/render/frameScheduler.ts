import { Context, Option } from 'effect'

// FRAME SCHEDULER

const STALLED_FRAME_TIMEOUT_MS = 100

const isDocumentHidden = (): boolean =>
  typeof document !== 'undefined' && document.visibilityState === 'hidden'

const cancelAnimationFrameIfPresent = (
  maybeRafId: Option.Option<number>,
): void => {
  if (Option.isSome(maybeRafId) && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(maybeRafId.value)
  }
}

const clearTimeoutIfPresent = (
  maybeTimerId: Option.Option<ReturnType<typeof setTimeout>>,
): void => {
  if (Option.isSome(maybeTimerId)) {
    clearTimeout(maybeTimerId.value)
  }
}

const scheduleMacrotask = (callback: () => void): (() => void) => {
  let isSettled = false

  const timerId = setTimeout(() => {
    if (isSettled) {
      return
    }
    isSettled = true
    callback()
  }, 0)

  return () => {
    if (isSettled) {
      return
    }
    isSettled = true
    clearTimeout(timerId)
  }
}

const scheduleVisibleFrame = (callback: () => void): (() => void) => {
  let isSettled = false
  let maybeRafId = Option.none<number>()
  let maybeTimerId = Option.none<ReturnType<typeof setTimeout>>()

  const onAnimationFrame = (): void => {
    if (isSettled) {
      return
    }
    isSettled = true
    maybeRafId = Option.none()
    clearTimeoutIfPresent(maybeTimerId)
    maybeTimerId = Option.none()
    callback()
  }

  const onTimeout = (): void => {
    if (isSettled) {
      return
    }
    isSettled = true
    maybeTimerId = Option.none()
    cancelAnimationFrameIfPresent(maybeRafId)
    maybeRafId = Option.none()
    callback()
  }

  const rafId = requestAnimationFrame(onAnimationFrame)
  if (!isSettled) {
    maybeRafId = Option.some(rafId)
    maybeTimerId = Option.some(setTimeout(onTimeout, STALLED_FRAME_TIMEOUT_MS))
  }

  return () => {
    if (isSettled) {
      return
    }
    isSettled = true
    cancelAnimationFrameIfPresent(maybeRafId)
    maybeRafId = Option.none()
    clearTimeoutIfPresent(maybeTimerId)
    maybeTimerId = Option.none()
  }
}

/**
 * @internal Schedules the runtime's batched render frames and the frame yields
 * used by {@link afterCommit} and {@link afterPaint}.
 *
 * Read through `Effect.serviceOption`, so it is never a requirement on an
 * application Effect. When absent, the runtime and `Render` helpers use
 * {@link browserFrameScheduler}.
 */
export class FrameScheduler extends Context.Service<
  FrameScheduler,
  Readonly<{
    scheduleFrame: (callback: () => void) => () => void
  }>
>()('@foldkit/FrameScheduler') {}

/**
 * @internal Default browser frame scheduler.
 *
 * In an actively painting window, `requestAnimationFrame` fires first and
 * cancels the fallback timer so renders stay frame-aligned with zero extra
 * patches. When the document is hidden, renders coalesce on a macrotask
 * without waiting on paused animation frames. When the window reports itself
 * visible yet the compositor pauses `requestAnimationFrame` (such as an
 * occluded window), the bounded fallback timer commits the pending frame and
 * cancels the stalled frame handle.
 */
export const browserFrameScheduler: typeof FrameScheduler.Service = {
  scheduleFrame: callback => {
    if (isDocumentHidden() || typeof requestAnimationFrame !== 'function') {
      return scheduleMacrotask(callback)
    }

    return scheduleVisibleFrame(callback)
  },
}
