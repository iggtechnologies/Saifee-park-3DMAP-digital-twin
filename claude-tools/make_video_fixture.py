import sys
import cv2
import numpy as np
from pathlib import Path
out = Path('tests/fixtures'); out.mkdir(parents=True, exist_ok=True)
for codec, name in (('avc1', 'walkthrough-h264.mp4'), ('mp4v', 'walkthrough-mpeg4.mp4')):
    p = out / name
    w = cv2.VideoWriter(str(p), cv2.VideoWriter_fourcc(*codec), 10, (320, 180))
    ok = w.isOpened()
    if ok:
        for i in range(40):
            f = np.full((180, 320, 3), (40 + i * 5) % 255, np.uint8)
            cv2.putText(f, f'synthetic {i}', (20, 90), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)
            w.write(f)
        w.release()
    print(codec, 'opened' if ok else 'NOT AVAILABLE', p.exists() and p.stat().st_size)
