/** Reads a light map away from the page, and hands back one byte for each point of it. Doing this on the page's own thread shows. */
self.onmessage = async ({ data: { id, file } }: MessageEvent<{ id: number; file: ArrayBuffer }>) => {
  try {
    const img = await createImageBitmap(new Blob([file], { type: 'image/avif' }));
    const { width: w, height: h } = img;
    const x = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true })!;
    x.drawImage(img, 0, 0);
    img.close();
    const from = new Uint32Array(x.getImageData(0, 0, w, h).data.buffer);
    const grey = new Uint8Array(w * h);
    for (let i = 0; i < grey.length; i += 1) grey[i] = from[i] & 255;
    self.postMessage({ id, w, h, grey }, { transfer: [grey.buffer] });
  } catch {
    self.postMessage({ id });
  }
};
export {};
