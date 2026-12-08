declare name "Delay of the Moss";
declare author "delay-of-the-moss";
declare version "0.1";
declare license "MIT";

// Delay + Fuzz (fuzz ONLY on the delay/wet path). PT2399-like delay, TL072-ish chain.
// Generate a JUCE plugin project with faust2juce (then build its VST3 target),
// or open in Faust Web IDE (faustide.grame.fr) -> Export VST/AU/Web.

import("stdfaust.lib");

time  = hslider("TIME [unit:ms]", 300, 30, 600, 1);
fb    = hslider("FEEDBACK",       0.45, 0.0, 0.90, 0.001);
fuzz  = hslider("FUZZ",           0.50, 0.0, 1.0, 0.001);
mix   = hslider("MIX",            0.50, 0.0, 1.0, 0.001);
level = hslider("LEVEL",          0.80, 0.0, 1.0, 0.001);

maxS  = 262144;                         // supports 600 ms up to 384 kHz
drive = 1.0 + fuzz*fuzz*40.0;           // fuzz gain

// asymmetric soft clip -> fuzz character (bias adds even harmonics)
fuzzShape(x) = ma.tanh(drive * (x + 0.02)) - ma.tanh(drive * 0.02);

// delay line with PT2399-ish bandwidth (LPF) + DC block (HPF)
delayTone = de.fdelay(maxS, time * 0.001 * ma.SR)
   : fi.lowpass(1, min(7000, 0.45 * ma.SR))
   : fi.highpass(1, 40);

// echo-only (first tap = delayed dry + repeats), does NOT contain the dry signal
wetEcho = _ : (+ ~ (delayTone : *(fb))) : delayTone;

dry = *(1.0);
wet = wetEcho : fuzzShape : *(mix);

process = _ <: (dry, wet) :> _ : *(level);