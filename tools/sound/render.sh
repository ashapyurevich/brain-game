#!/bin/bash
# Renders Brain Game cues from VCSL (CC0) recordings. Key: C# major pentatonic (C# D# F G# A#),
# matching the C#/G# drone of "Harmony in the Mists".
set -e
V="$1"; OUT="$2"; mkdir -p "$OUT/tmp"
K="$V/kalimba/MBira3_pluck_Main"
kal(){ echo "${K}_$1_"*.wav; }
CH="$V/hand_chimes"
SR=48000

# note SRC SEMITONES START DUR FADE LOWPASS OUTNAME  -> mono float wav, pitch by resampling
note(){
  local src="$1" st="$2" ss="$3" d="$4" fade="$5" lp="$6" o="$7"
  local in=$(ffprobe -v error -show_entries stream=sample_rate -of csv=p=0 "$src")
  local r=$(python3 -I -c "print(round($in*2**($st/12)))")
  ffmpeg -v error -y -i "$src" -af "pan=mono|c0=.5*c0+.5*c1,asetrate=$r,aresample=$SR,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.004,atrim=start=$(python3 -I -c "print(float($ss))"):duration=$(python3 -I -c "print(float($d))"),asetpts=PTS-STARTPTS,highpass=f=90,lowpass=f=$lp,afade=t=in:d=0.004,afade=t=out:st=$(python3 -I -c "print(float(max(0,$d-$fade)))"):d=$(python3 -I -c "print(float($fade))")" -c:a pcm_f32le "$OUT/tmp/$o.wav"
}
# mix OUT DELAY1 FILE1 GAIN1 [DELAY2 FILE2 GAIN2 ...]
mix(){
  local o="$1"; shift; local ins=() f="" i=0 labels=""
  while [ $# -gt 0 ]; do ins+=(-i "$OUT/tmp/$2.wav"); f+="[$i]adelay=$(python3 -I -c "print(int($1*1000))"),volume=$3[a$i];"; labels+="[a$i]"; i=$((i+1)); shift 3; done
  ffmpeg -v error -y "${ins[@]}" -filter_complex "${f}${labels}amix=inputs=$i:normalize=0:duration=longest" -c:a pcm_f32le "$OUT/tmp/$o.wav"
}
# finish NAME PEAK_DB  -> peak-normalised; WAV 24 kHz if short, Opus mono if long
finish(){
  local n="$1" pk="$2" src="$OUT/tmp/$1.wav"
  local mx=$(ffmpeg -nostats -i "$src" -af volumedetect -f null - 2>&1 | awk '/max_volume/{print $5}')
  local g=$(python3 -I -c "print($pk-($mx))")
  local d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$src")
  rm -f "$OUT/$n.wav" "$OUT/$n.ogg"
  if python3 -I -c "import sys;sys.exit(0 if $d<0.8 else 1)"; then
    ffmpeg -v error -y -i "$src" -af "volume=${g}dB,aresample=24000" -c:a pcm_s16le "$OUT/$n.wav"
  else
    ffmpeg -v error -y -i "$src" -af "volume=${g}dB" -c:a libopus -b:a 40k -ac 1 "$OUT/$n.ogg"
  fi
}

# ---- taps: very short, very soft kalimba ----
note "$(kal F4_k21)"   0 0 .32 .22 3200 step;     finish step -20
note "$(kal C#5)"      0 0 .45 .32 2600 page;     finish page -19
# ---- correct answers: rising pentatonic, one kalimba timbre ----
note "$(kal A#4)"      0 0 .55 .38 3000 hit0;     finish hit0 -15
note "$(kal C#5)"      0 0 .55 .38 3000 hit1;     finish hit1 -15
note "$(kal C#5)"      2 0 .55 .38 3100 hit2;     finish hit2 -15
note "$(kal E5)"       1 0 .55 .38 3200 hit3;     finish hit3 -15
note "$(kal G#5)"      0 0 .55 .38 3300 hit4;     finish hit4 -15
# ---- gentle "not this": low wooden slit drum, no buzz ----
note "$V/slit_drum/LogDrumLo_MedM_v1_rr1_Sum.wav" -1 0 .5 .35 1400 miss;  finish miss -17
note "$V/slit_drum/LogDrumHi_MedM_v1_rr1_Sum.wav"  0 0 .3 .22 1800 count; finish count -20
note "$V/slit_drum/LogDrumHi_MedM_v2_rr1_Sum.wav"  0 0 .22 .16 1600 rush; finish rush -22
# ---- start / time: hand chimes ----
note "$CH/sus_G#4_r01_main.wav" 0 0 1.6 1.2 5000 start; finish start -16
note "$CH/sus_C3_r01_main.wav"  1 0 2.2 1.7 3000 time;  finish time -15
# ---- level (settings preview): kalimba C#5 F5 G#5 arpeggio ----
note "$(kal E5)" 1 0 .9 .7 4000 kE5
note "$(kal G#5)" 0 0 .9 .7 4200 kG5
note "$(kal C#5)" 0 0 .9 .7 3800 kC5
mix level .0 kC5 1 .11 kE5 .9 .22 kG5 .8;  finish level -14
# ---- promote: quick rising kalimba F4 G#4 C#5 ----
note "$(kal F4_k21)" 0 0 .7 .5 3600 kF4
note "$(kal G4)"     1 0 .7 .5 3800 kGs4
mix promote 0 kF4 1 .08 kGs4 .9 .16 kC5 .85; finish promote -14
# ---- badge: Nepalese hand bell (A#) ----
note "$V/hand_bells/HB_2.wav" -12 0 1.9 1.4 3000 badge; finish badge -16
# ---- unlock: wine glass D#4 ring ----
note "$V/wine_glasses/glass1_D#4_Fast_1_Decay.wav" 0 0 2.4 1.6 6000 unlock; finish unlock -14
# ---- stamp: two hand chimes G#4 + C#5 ----
note "$CH/sus_G#4_r01_main.wav" 0 0 2.6 2.0 5000 cG4
note "$CH/sus_C5_r01_main.wav"  1 0 2.6 2.0 5200 cC5
mix stamp 0 cG4 1 .12 cC5 .85; finish stamp -13
# ---- speech babble (Chip): tiny kalimba plucks ----
note "$(kal D#4_k20)" 0 0 .16 .11 3000 oo;    finish oo -16
note "$(kal F4_k21)"  0 0 .16 .11 3200 ah;    finish ah -16
note "$(kal A#4)"     0 0 .15 .10 3400 ee;    finish ee -16
note "$(kal C#5)"     0 0 .14 .10 3600 chirp; finish chirp -16
# ---- arrivals 1..5: growing chime chord + wind chimes for the bigger ones ----
note "$CH/sus_C4_r01_main.wav"   1 0 4.5 3.2 4500 aC4
note "$CH/sus_D#4_r01_main.wav" 0 0 4.5 3.2 4500 aDs4 2>/dev/null || note "$CH/sus_D4_r01_main.wav" 1 0 4.5 3.2 4500 aDs4
note "$CH/sus_E4_r01_main.wav"   1 0 4.5 3.2 4700 aF4
note "$CH/sus_G#4_r01_main.wav"  0 0 4.5 3.2 4800 aGs4
note "$CH/sus_A#3_r01_main.wav"  0 0 4.5 3.2 4200 aAs3
note "$CH/sus_C5_r01_main.wav"   1 0 4.5 3.2 5200 aC5
note "$V/mark_trees/windchimes_slowAsc1.wav" 0 0 4.2 2.6 9000 trees
mix arrive1 0 aC4 1 .25 aGs4 .8;                                    finish arrive1 -13
mix arrive2 0 aC4 1 .22 aF4 .85 .44 aGs4 .8;                        finish arrive2 -13
mix arrive3 0 aAs3 .9 .22 aC4 .9 .44 aF4 .8 .66 aGs4 .8;            finish arrive3 -13
mix arrive4 0 trees .35 .3 aC4 .9 .52 aF4 .8 .74 aGs4 .8 .96 aC5 .75; finish arrive4 -13
mix arrive5 0 trees .45 .2 aAs3 .9 .42 aC4 .9 .64 aDs4 .8 .86 aF4 .8 1.08 aGs4 .75 1.3 aC5 .75; finish arrive5 -12
rm -rf "$OUT/tmp"
ls -la "$OUT"
