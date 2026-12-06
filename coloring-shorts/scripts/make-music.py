"""Telifsiz arka plan müziği üretir: tamamen bu script ile sentezlenmiş özgün bir melodi.
Harici ses örneği veya telifli kayıt kullanılmaz.

Kullanım: python3 scripts/make-music.py  ->  public/music/fon.mp3 (ffmpeg ile MP3'e çevrilir)
"""
import math, os, struct, subprocess, wave

ROOT = os.path.join(os.path.dirname(__file__), "..")
OUT_DIR = os.path.join(ROOT, "public", "music")
os.makedirs(OUT_DIR, exist_ok=True)
RATE = 44100
DURATION = 30.0
BPM = 92
BEAT = 60.0 / BPM

NOTE = {"C4": 261.63, "D4": 293.66, "E4": 329.63, "F4": 349.23, "G4": 392.0,
        "A4": 440.0, "B4": 493.88, "C5": 523.25, "D5": 587.33, "E5": 659.25, "G3": 196.0, "C3": 130.81, "F3": 174.61}

# Basit, neşeli ve yavaş bir melodi (C majör): (nota, süre_vuruş)
MELODY = [("C5", 1), ("E5", 1), ("G4", 1), ("E5", 1),
          ("D5", 1), ("C5", 1), ("A4", 1), ("G4", 1),
          ("F4", 1), ("A4", 1), ("C5", 1), ("A4", 1),
          ("G4", 2), ("E4", 2)]
BASS = [("C3", 4), ("F3", 4), ("C3", 4), ("G3", 4)]

def tone(freq, t):
    # Yumuşak bir flüt benzeri ton: temel + hafif 2. harmonik
    return math.sin(2 * math.pi * freq * t) + 0.25 * math.sin(4 * math.pi * freq * t)

def envelope(i, n):
    a = min(1.0, i / (0.02 * RATE))
    r = min(1.0, (n - i) / (0.25 * RATE))
    return a * r

samples = [0.0] * int(DURATION * RATE)

def add_note(start_s, length_s, freq, gain):
    s0 = int(start_s * RATE)
    n = int(length_s * RATE)
    for i in range(n):
        idx = s0 + i
        if idx >= len(samples):
            break
        t = i / RATE
        samples[idx] += gain * envelope(i, n) * tone(freq, t)

# Melodi
t = 0.0
while t < DURATION - 0.5:
    for note, beats in MELODY:
        if t >= DURATION - 0.5:
            break
        add_note(t, beats * BEAT * 0.92, NOTE[note], 0.22)
        t += beats * BEAT
# Yumuşak bas
t = 0.0
while t < DURATION - 0.5:
    for note, beats in BASS:
        if t >= DURATION - 0.5:
            break
        add_note(t, beats * BEAT * 0.95, NOTE[note], 0.14)
        t += beats * BEAT

# Başta ve sonda yumuşak geçiş
fade = int(1.5 * RATE)
for i in range(fade):
    samples[i] *= i / fade
    samples[-1 - i] *= i / fade

peak = max(abs(x) for x in samples) or 1.0
wav_path = os.path.join(OUT_DIR, "fon.wav")
with wave.open(wav_path, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(RATE)
    frames = b"".join(struct.pack("<h", int(32767 * 0.6 * x / peak)) for x in samples)
    w.writeframes(frames)

subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav_path, "-codec:a", "libmp3lame", "-b:a", "128k",
                os.path.join(OUT_DIR, "fon.mp3")], check=True)
os.remove(wav_path)
print("Müzik hazır:", os.path.join(OUT_DIR, "fon.mp3"))
