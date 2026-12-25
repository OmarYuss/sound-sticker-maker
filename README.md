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
