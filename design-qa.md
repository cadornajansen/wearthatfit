# Sampayan hero verification

Compared the selected ImageGen mock with the production homepage at 1586 × 992. The capture used one device pixel per CSS pixel. Both views have a white background. The garment positions in the live capture reflect a moment shortly after motion started.

[Selected mock](C:/Users/DDCic/AppData/Local/Temp/codex-clipboard-20cc0d7c-ebc0-4113-95d8-1506dc41cd25.png) · [Production capture](C:/Users/DDCic/AppData/Local/Temp/moodwear-photo-final-lkgf5khw/chromium.png) · [Side-by-side comparison at half scale](C:/Users/DDCic/AppData/Local/Temp/moodwear-photo-final-lkgf5khw/comparison.png)

## Visual checks

- All five upper garments and all four lower garments retain distinct silhouettes, fabric details, and wooden pegs. The tops use generated cutouts. The trousers come directly from the mock.
- The first desktop capture had a narrower headline. Widening the desktop heading brought its edges into alignment with the reference while preserving the mobile wrap.
- The first phone capture showed faint horizontal lines across dark trousers. Overlapping the image bands in device pixels resolved the seams in the final 390 × 844 capture. [Phone capture](C:/Users/DDCic/AppData/Local/Temp/moodwear-photo-final-lkgf5khw/mobile.png)

## Behavior checks

- A 68-second simulated run covered a full cycle of each row. Tops traveled left and trousers traveled right. The peg region stayed rigid and the hems moved independently of the track.
- Pause froze the displayed frame, and Play resumed it. Reduced-motion mode displayed the reference still until Play was selected. An unavailable canvas or missing garment sheet also retained the still.
- Chromium and Windows WebKit rendered the production page without runtime errors. The layout fit 320 px and 390 px widths. These were browser viewport checks on a desktop machine.

The captures above are local temporary test artifacts. The artwork used by the application lives in `public/sampayan/`.

Final result: passed
