---
'foldkit': patch
---

Prevent scheduled DOM renders and `Render.afterCommit` / `Render.afterPaint` waiters from stalling when the browser pauses `requestAnimationFrame` in a hidden tab or an occluded window.

When `document.visibilityState` is `'hidden'`, renders now coalesce on a cancellable macrotask instead of blocking on paused animation frames. In visible windows, `requestAnimationFrame` still commits first when the browser is painting normally, while a bounded fallback timer commits the pending frame and cancels the stalled frame handle if the compositor stops delivering animation frames. Pending frame callbacks and fallback timers are cancelled when a runtime is disposed or crashes.
