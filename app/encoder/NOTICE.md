# The image encoder's files

These files are not ek-ungli's own. `fetch.sh` fetches them and checks each against its published hash.

- `dinov2-small-q.onnx`: DINOv2-small, by Meta Platforms, released under the Apache License 2.0 (https://huggingface.co/facebook/dinov2-small, https://github.com/facebookresearch/dinov2); converted to ONNX and quantised by Xenova (https://huggingface.co/Xenova/dinov2-small, revision c2bb04a51fab207c420665f1946016107bffc701). Oquab and others, *DINOv2: Learning Robust Visual Features without Supervision*, 2023.
- `ort.wasm.bundle.min.mjs`, `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm`: ONNX Runtime Web 1.31.1, copyright Microsoft Corporation, released under the MIT License (https://github.com/microsoft/onnxruntime, https://www.npmjs.com/package/onnxruntime-web).

The Apache License 2.0 is at https://www.apache.org/licenses/LICENSE-2.0 and the MIT License at https://opensource.org/license/mit.
