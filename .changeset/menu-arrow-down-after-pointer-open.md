---
'@foldkit/ui': patch
---

Pressing ArrowDown in a `Menu` that was opened with the pointer now activates the first enabled item. No item is active after a pointer open, and ArrowDown used to skip to the second one. ArrowUp still activates the last enabled item, and nothing changes once an item is active.
