// The frozen image encoder under an image model that starts from one (his words, 1 December 2026: "visual base model...", and of the two
// starts, "Let the maker choose"). DINOv2-small (Meta, Apache-2.0), the quantised ONNX file of Xenova/dinov2-small at revision c2bb04a,
// run by onnxruntime-web 1.31.1 (MIT) in this browser. It writes no text: it turns a picture into 384 numbers, which the model's head reads.
// Its files are served from beside this one (fetch.sh fetches them and checks their hashes); nothing is sent anywhere.
import { imageText } from '../model.js';

let ready;
const load = () => (ready ||= (async () => {
  const ort = await import(new URL('ort.wasm.bundle.min.mjs', import.meta.url).href);
  ort.env.wasm.numThreads = 1; ort.env.wasm.wasmPaths = new URL('./', import.meta.url).href;
  return { ort, session: await ort.InferenceSession.create(new URL('dinov2-small-q.onnx', import.meta.url).href) };
})());

// A picture to the item: the small copy a model that starts from nothing reads (and the keying sheet shows), then '|emb:' and the encoder's
// 384 numbers, each scaled to the largest and kept as one signed byte.
export async function encodedPicture(file) {
  const { ort, session } = await load(), bmp = await createImageBitmap(file);
  const k = Math.min(1, 512 / Math.max(bmp.width, bmp.height)), w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const sc = new OffscreenCanvas(w, h), sg = sc.getContext('2d'); sg.drawImage(bmp, 0, 0, w, h);
  const small = imageText(sg.getImageData(0, 0, w, h).data, w, h);
  // the encoder's view: the whole picture on white, 224 by 224, not cropped, so a diagram's edges stay; scaled and normalised as DINOv2 was trained
  const S = 224, c = new OffscreenCanvas(S, S), g = c.getContext('2d'), f = S / Math.max(bmp.width, bmp.height), dw = bmp.width * f, dh = bmp.height * f;
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); g.drawImage(bmp, (S - dw) / 2, (S - dh) / 2, dw, dh);
  const px = g.getImageData(0, 0, S, S).data, x = new Float32Array(3 * S * S), mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  for (let i = 0; i < S * S; i++) for (let ch = 0; ch < 3; ch++) x[ch * S * S + i] = (px[i * 4 + ch] / 255 - mean[ch]) / std[ch];
  const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, S, S]) });
  const pooled = Object.values(out).find((t) => t.dims.length === 2) || out[session.outputNames[0]];
  const v = Array.from(pooled.data).slice(0, 384), top = Math.max(...v.map(Math.abs)) || 1;
  let bin = ''; for (const n of v) bin += String.fromCharCode(Math.round(n / top * 127) & 255);
  return small + '|emb:' + btoa(bin);
}
