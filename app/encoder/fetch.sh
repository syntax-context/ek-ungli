#!/usr/bin/env bash
# Fetch the image encoder's files into this folder and check each against its published hash (they stay out of git: .gitignore).
# DINOv2-small (Meta, Apache-2.0) as quantised ONNX from Xenova/dinov2-small at a fixed revision; onnxruntime-web 1.31.1 (MIT) from npm.
set -euo pipefail
cd "$(dirname "$0")"
R=c2bb04a51fab207c420665f1946016107bffc701
curl -fsSL -o dinov2-small-q.onnx "https://huggingface.co/Xenova/dinov2-small/resolve/$R/onnx/model_quantized.onnx"
echo "3afdc8bc63b50558d6e5770f5b799bb82455c2311183a2de43803f343a29d917  dinov2-small-q.onnx" | shasum -a 256 -c -
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
curl -fsSL -o "$tmp/ort.tgz" https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.31.1.tgz
[ "$(openssl dgst -sha512 -binary "$tmp/ort.tgz" | base64 | tr -d '\n')" = "5GeH+bWQ+HxM10z7erGlsWqryrwMbSvm/1tkIsKTT48g0fI19VXVVC435t4t7VsPdSQeS7NmuZPXrQ73k82URw==" ] || { echo "onnxruntime-web's hash does not match"; exit 1; }
tar -xzf "$tmp/ort.tgz" -C "$tmp"
cp "$tmp/package/dist/ort.wasm.bundle.min.mjs" "$tmp/package/dist/ort-wasm-simd-threaded.mjs" "$tmp/package/dist/ort-wasm-simd-threaded.wasm" .
echo "fetched: dinov2-small-q.onnx, ort.wasm.bundle.min.mjs, ort-wasm-simd-threaded.mjs, ort-wasm-simd-threaded.wasm"
