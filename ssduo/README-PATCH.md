# JinSB / Snip — iPhone Duo Fix (v4, No Translation Risk)

This build reverts **all** translation changes back to the original untouched `tweak.js` and `editor.html` strings so nothing breaks in `tr()`, regexes, or preference keys.

## Only 2 Surgical Changes Applied
1. **Dynamic Island / iPhone Duo Top Clearance (`editor.html`)**
   - Portrait `#safe` top inset raised to `max(66px, calc(env(safe-area-inset-top) + 8px))` and bottom inset to `max(34px, env(safe-area-inset-bottom))`.
   - `paint()` clamps `topSafe` to `66px` in portrait so `#modes`, `#tools`, `#actions`, and `markup.fit()` stay clear of the Dynamic Island.
   - Portrait `#compose` top padding raised to `max(76px, calc(env(safe-area-inset-top) + 12px))`.

2. **Hide Stock Screenshot UI After Saving (`native-edit.js`)**
   - `hideStockScreenshotUI(h)` sets `alpha: 0` and `hidden: true` on `SSScreenshotsWindow`.
   - `previewAfterSave()` skips `_sendEnvironmentDescription:withCompletion:` and calls `showSavedPreview(...)` directly while hiding the stock screenshot window.
