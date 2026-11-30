#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""离线中文 OCR 常驻工作进程（RapidOCR / PP-OCRv4 ONNX，本地 CPU 推理，无需任何 API Key）。

协议：stdin 每行一个 JSON 请求，stdout 每行一个 JSON 响应。
请求：{"id": 1, "images": ["<base64 jpeg/png>", ...]}
响应：{"id": 1, "pages": [{"lines": [{"text": "...", "x": 0, "y": 0, "w": 0, "h": 0}], "width": 0, "height": 0}],
       "ok": true, "error": null}
"""
import base64
import io
import json
import sys

def main():
    try:
        from rapidocr_onnxruntime import RapidOCR
        import numpy as np
        from PIL import Image
    except Exception as exc:  # pragma: no cover
        sys.stdout.write(json.dumps({"ok": False, "error": "deps_missing: %s" % exc}) + "\n")
        sys.stdout.flush()
        return
    engine = RapidOCR()
    sys.stdout.write(json.dumps({"ok": True, "ready": True}) + "\n")
    sys.stdout.flush()

    for raw in sys.stdin:
        raw = raw.strip()
        if not raw:
            continue
        req_id = None
        try:
            req = json.loads(raw)
            req_id = req.get("id")
            pages = []
            for b64 in req.get("images") or []:
                if "," in b64 and b64.strip().startswith("data:"):
                    b64 = b64.split(",", 1)[1]
                img_bytes = base64.b64decode(b64)
                img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
                width, height = img.size
                arr = np.array(img)
                result, _ = engine(arr)
                lines = []
                for item in result or []:
                    box, text, score = item[0], item[1], item[2]
                    try:
                        score = float(score)
                    except Exception:
                        score = 0.0
                    xs = [float(p[0]) for p in box]
                    ys = [float(p[1]) for p in box]
                    lines.append({
                        "text": str(text),
                        "x": min(xs),
                        "y": min(ys),
                        "w": max(xs) - min(xs),
                        "h": max(ys) - min(ys),
                        "score": round(score, 4),
                    })
                pages.append({"lines": lines, "width": width, "height": height})
            sys.stdout.write(json.dumps({"id": req_id, "ok": True, "pages": pages, "error": None}, ensure_ascii=False) + "\n")
        except Exception as exc:
            sys.stdout.write(json.dumps({"id": req_id, "ok": False, "error": str(exc)}) + "\n")
        sys.stdout.flush()

if __name__ == "__main__":
    main()
