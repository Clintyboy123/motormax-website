# Archived: Mercedes-Benz logo in the specialists section (2 Dec 2026)

Removed at Clint's request; the animated dot-matrix star (js/halftone.js) now carries the Mercedes mark, centred under the section.

To restore: move `mercedes-benz.png` back to `site/assets/`, then in `site/index.html` add after the heading block inside `#specialists .col-head`:

```html
<figure class="marque reveal" data-halftone-clear>
  <img src="assets/mercedes-benz.png?v=1" alt="Mercedes-Benz" width="720" height="474" loading="lazy">
</figure>
```

and in `site/css/style.css`:

```css
.marque { margin: var(--s6) 0 0; width: 240px; }
.marque img { width: 100%; opacity: 0.92; }
/* phone (max-width: 767px): */
.marque { width: 168px; margin: var(--s5) auto 0; }
```
