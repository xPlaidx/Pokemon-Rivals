#!/usr/bin/env python3
"""Render the original percussion stem used for the Champion final-Pokémon cue.

This renders only the overlay, not the existing trainer soundtrack. The
eight-beat phrase is an independently synthesized kick/tom/snare/hat layer.
"""
from array import array
from pathlib import Path
import math
import random
import wave

rate = 22050
beat = 60 / 198
beats = 8
rng = random.Random(9)
length = round(rate * beat * beats)
frames = [0.0] * (length * 2)


def hit(at, kind, strength=1.0, pan=0.0):
    start = round(at * beat * rate)
    seconds = {"kick": .22, "tom": .26, "snare": .14, "hat": .095, "riser": .26}[kind]
    volume = {"kick": .055, "tom": .048, "snare": .032, "hat": .013, "riser": .018}[kind]
    last = 0.0
    for j in range(round(rate * seconds)):
        t = j / rate
        noise = rng.uniform(-1, 1)
        high = (noise - last) * .5
        last = noise
        if kind in ("kick", "tom"):
            f, drop = (63, 92) if kind == "kick" else (108, 64)
            phase = math.tau * (f * t + drop * .026 * (1 - math.exp(-t / .026)))
            y = (.87 * math.sin(phase) + .13 * math.sin(phase * 2.01))
            y *= math.exp(-t * (18 if kind == "kick" else 12))
            y += .09 * high * math.exp(-t * 82)
        elif kind == "snare":
            y = (.77 * high + .23 * math.sin(math.tau * 177 * t)) * math.exp(-t * 28)
        elif kind == "hat":
            y = (.7 * high + .3 * math.sin(math.tau * 3170 * t) * math.sin(math.tau * 2513 * t)) * math.exp(-t * 57)
        else:
            y = high * (.1 + math.sin(math.pi * t / .26) ** 2)
        fade = min(1, t / .004, max(0, (seconds - t) / .02))
        y *= fade * strength * volume * 2.35 / .88
        # Preserve ringing drum tails across the eight-beat loop boundary.
        i = ((start + j) % length) * 2
        frames[i] += y * math.sqrt(1 - pan)
        frames[i + 1] += y * math.sqrt(1 + pan)


for b in range(beats):
    if b % 4 in (0, 2):
        hit(b, "kick", 1 if b % 4 == 0 else .78)
    if b % 4 in (1, 3):
        hit(b, "snare", .72 if b % 4 == 1 else .91, .06)
    hit(b + .5, "hat", .72, -.21)
    if b % 4 == 2:
        hit(b + .75, "tom", .64, .30)
    if b == 0:
        hit(b, "tom", .93, -.23)
        hit(b, "riser", 1, .14)
    if b == 7:
        hit(b + .75, "snare", .62, .21)
        hit(b + .875, "hat", .8, -.30)

path = Path(__file__).resolve().parents[1] / "public/emerald/audio/battle/mus_trainer_final_pulse.wav"
samples = array("h", (round(x * 32767) for x in frames))
with wave.open(str(path), "wb") as out:
    out.setparams((2, 2, rate, 0, "NONE", "not compressed"))
    out.writeframes(samples.tobytes())
print(path.name, len(samples) // 2, "stereo samples")
