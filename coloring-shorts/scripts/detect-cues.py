"""Müziğin ilk saniyelerinde belirgin vuruş (onset) anlarını bulur ve
src/cues/butterflys-wings.ts dosyasını üretir.

Kullanım: python3 scripts/detect-cues.py <mp3> [kaç_vuruş]
Renk sırası sabittir: yellow, blue, red, green (palet her adımda büyür).
"""
import math, os, struct, subprocess, sys

src = sys.argv[1]
count = int(sys.argv[2]) if len(sys.argv) > 2 else 4
RATE = 8000
raw = subprocess.run(
    ["ffmpeg", "-v", "error", "-i", src, "-t", "14", "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"],
    check=True, capture_output=True).stdout
samples = struct.unpack("<%dh" % (len(raw) // 2), raw)

HOP = int(0.02 * RATE)
rms = []
for i in range(0, len(samples) - HOP, HOP):
    chunk = samples[i:i + HOP]
    rms.append(math.sqrt(sum(x * x for x in chunk) / HOP))
flux = [0.0] + [max(0.0, rms[i] - rms[i - 1]) for i in range(1, len(rms))]

# Yerel tepe noktaları; 1.0 - 10.0 sn arası, en güçlü olanlar seçilir.
W = int(0.3 / 0.02)
peaks = []
for i in range(W, len(flux) - W):
    t = i * 0.02
    if t < 1.0 or t > 12.0:
        continue
    window = flux[i - W:i + W + 1]
    if flux[i] == max(window) and flux[i] > 0:
        peaks.append((flux[i], t))
peaks.sort(reverse=True)
chosen = []
for strength, t in peaks:
    if all(abs(t - c) >= 1.8 for c in chosen):
        chosen.append(t)
    if len(chosen) == count:
        break
chosen.sort()

COLORS = ["yellow", "blue", "red", "green", "orange", "pink"]
DUR = 1.8
lines = []
for i, t in enumerate(chosen):
    names = COLORS[: i + 1]
    lines.append("  {start: %.2f, end: %.2f, colors: [%s]}," % (
        t, t + DUR, ", ".join("'%s'" % n for n in names[-4:])))
out = os.path.join(os.path.dirname(__file__), "..", "src", "cues", "butterflys-wings.ts")
with open(out, "w") as f:
    f.write("import type {PaletteCue} from './types';\n\n")
    f.write("/** scripts/detect-cues.py ile vuruş analizinden üretildi. */\n")
    f.write("export const BUTTERFLY_CUES: PaletteCue[] = [\n" + "\n".join(lines) + "\n];\n")
print("cues:", [round(t, 2) for t in chosen])
