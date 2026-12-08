#!/usr/bin/env python3
"""delay-of-the-moss — offline reference DSP (stdlib only, no numpy).

Same signal chain as the web/Faust versions:
  dry -> sum
  dry -> delay(line, feedback, PT2399-ish LPF) -> fuzz(asym tanh) -> mix -> sum
  fuzz lives ONLY on the delay/wet path.

Usage:
  python delay_of_the_moss.py in.wav out.wav [--time .3 --fb .45 --fuzz .5 --mix .5 --level .8]
  python delay_of_the_moss.py                # no args -> builds a demo riff + renders demo_out.wav
"""
import sys, math, wave, struct, argparse, os

def read_wav(path):
    with wave.open(path, "rb") as w:
        nch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        raw = w.readframes(n)
    if sw != 2:
        raise ValueError("нужен 16-bit PCM WAV")
    data = struct.unpack("<%dh" % (len(raw) // 2), raw)
    if nch > 1:
        data = data[0::nch]
    return [s / 32768.0 for s in data], sr

def write_wav(path, samples, sr):
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        frames = bytearray()
        for s in samples:
            v = int(max(-1.0, min(1.0, s)) * 32767)
            frames += struct.pack("<h", v)
        w.writeframes(bytes(frames))

def process(samples, sr, time=0.30, fb=0.45, fuzz=0.5, mix=0.5, level=0.8):
    maxd = int(1.2 * sr)
    buf = [0.0] * maxd
    w = 0
    a_lp = 1.0 - math.exp(-2.0 * math.pi * 7000.0 / sr)   # reconstruction / feedback LP
    a_hp = 1.0 - math.exp(-2.0 * math.pi * 40.0 / sr)     # DC block HP
    drive = 1.0 + fuzz * fuzz * 40.0
    bias = math.tanh(drive * 0.02)
    olp = 0.0            # output lowpass state
    lpf = 0.0            # feedback lowpass state
    hpx = 0.0; hpy = 0.0 # feedback highpass state
    D = max(1, min(maxd - 1, int(time * sr)))
    out = [0.0] * len(samples)
    for i, x in enumerate(samples):
        r = (w - D) % maxd
        dout = buf[r]
        # output reconstruction lowpass + fuzz (only on delayed/wet signal)
        olp += a_lp * (dout - olp)
        fz = math.tanh(drive * (olp + 0.02)) - bias
        wet = fz * mix
        out[i] = (x + wet) * level
        # feedback: delayed -> LP -> HP -> * fb, summed with input
        lpf += a_lp * (dout - lpf)
        hpy = a_hp * (hpy + lpf - hpx); hpx = lpf
        buf[w] = x + fb * hpy
        w = (w + 1) % maxd
    return out

def gen_demo(sr=48000, dur=4.0):
    n = int(sr * dur)
    out = [0.0] * n
    notes = [110.0, 146.83, 164.81, 130.81, 110.0, 98.0]
    step = 0.55
    for idx, f0 in enumerate(notes):
        t0 = int(idx * step * sr)
        m = int(0.5 * sr)
        for k in range(m):
            if t0 + k >= n: break
            t = k / sr
            env = math.exp(-t * 6.0)
            s = (math.sin(2*math.pi*f0*t)
                 + 0.5*math.sin(2*math.pi*2*f0*t)
                 + 0.25*math.sin(2*math.pi*3*f0*t))
            out[t0 + k] += 0.28 * env * s
    return out

def stats(name, x):
    pk = max((abs(v) for v in x), default=0.0)
    rms = math.sqrt(sum(v*v for v in x) / max(1, len(x)))
    print("  %-10s peak=%.3f rms=%.3f len=%d" % (name, pk, rms, len(x)))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inp", nargs="?", help="входной WAV (16-bit PCM)")
    ap.add_argument("out", nargs="?", help="выходной WAV")
    ap.add_argument("--time", type=float, default=0.30)
    ap.add_argument("--fb", type=float, default=0.45)
    ap.add_argument("--fuzz", type=float, default=0.5)
    ap.add_argument("--mix", type=float, default=0.5)
    ap.add_argument("--level", type=float, default=0.8)
    a = ap.parse_args()
    here = os.path.dirname(os.path.abspath(__file__))
    if a.inp:
        samples, sr = read_wav(a.inp)
        outp = a.out or os.path.join(here, "out.wav")
    else:
        sr = 48000
        samples = gen_demo(sr)
        write_wav(os.path.join(here, "demo_in.wav"), samples, sr)
        outp = a.out or os.path.join(here, "demo_out.wav")
        print("demo input -> demo_in.wav")
    y = process(samples, sr, a.time, a.fb, a.fuzz, a.mix, a.level)
    write_wav(outp, y, sr)
    print("params: time=%.3fs fb=%.2f fuzz=%.2f mix=%.2f level=%.2f" % (a.time, a.fb, a.fuzz, a.mix, a.level))
    stats("input", samples); stats("output", y)
    print("written:", outp)

if __name__ == "__main__":
    main()