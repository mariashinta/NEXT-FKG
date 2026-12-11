# FE-S6-03 dashboard evidence

Visual comparison of `/dashboard` against `dist/index.html` at 1440, 900, and 390 px.
The 1440, 900, and 390 images come from the production build served on the test
stack. The empty and error images come from the Playwright `dashboard-wiring`
scenario at the default 1280 px viewport.

## Checks

- 1440, 900, and 390 px: `document.documentElement.scrollWidth` equals
  `clientWidth`, so the page does not overflow.
- 390 px: the class table scrolls inside its card (`scrollWidth` 600,
  `clientWidth` 358) instead of widening the page.
- Empty scope: four metrics show zero, the class table and archive card show
  their empty states.
- Read failure: the page shows the recovery message and a retry action.

## Deliberate deviations from the mockup

- The page title stays "Dasbor" instead of the mockup greeting so the heading
  is stable across read times.
- The class table keeps one archive status column: `Lengkap`, `Sebagian`,
  `Menunggu`, or `Belum tersedia` when the archive summary read fails. The
  DHK and DHUN counts remain in the archive card.
- The Akses Cepat Kelas card is not rendered yet. FE-S6-04 (#181) owns the
  card and its class picker dialog.
