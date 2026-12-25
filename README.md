# Sound sticker maker

Browser app that turns a short video, picture or GIF with sound into a 512x512 MP4 for use as a sound sticker. All media is processed on the device.

```
npm install
npm run dev
npm test
npm run build
```

- `src/core`: trim, crop, text, sound, recording, decoding and export
- `src/app`: interface
- `src/i18n`: Arabic, Hebrew and English strings
- `test.html`: export test page for checking new phones (`?aac=wasm` forces the WebAssembly AAC encoder)

Pushing to `main` tests, builds and deploys the site.

## Status

Paused in December 2026. The editor, text, sound, recording, export and import guide work.

Not done: FAQ, privacy, terms and contact pages, ad slots, consent banner, own domain. The site is set to `noindex`.

Not verified: iPhone, voice recording and text on a real phone, and whether WhatsApp keeps more than 5 seconds of sound for pictures.
