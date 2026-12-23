---
'@foldkit/ui': patch
---

Pressing ArrowUp in an open `Combobox` without an active item now activates the last enabled item. It used to activate the second-to-last one. The list is in this state after it is opened with the toggle button, for example. ArrowDown still activates the first enabled item, and nothing changes once an item is active.
