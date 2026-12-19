import re,sys,base64,os
html,render,music=sys.argv[1:4]
s=open(html,encoding='utf-8').read()
def blob(path): return base64.b64encode(open(path,'rb').read()).decode()
def wrap(b): return '\n'.join(b[i:i+4000] for i in range(0,len(b),4000))
files={os.path.splitext(f)[0]:os.path.join(render,f) for f in os.listdir(render)}
files['shore']=music
# remove unused bloom clip
s,n=re.subn(r'<script id="clip-bloom" type="audio/wav">.*?</script>\n?','',s,flags=re.S); assert n==1
done=set()
def rep(m):
    name=m.group(1)
    if name not in files: raise SystemExit('no file for '+name)
    p=files[name]; kind='ogg' if p.endswith('.ogg') else 'wav'
    done.add(name)
    return f'<script id="clip-{name}" type="audio/{kind}">\n{wrap(blob(p))}\n</script>'
s=re.sub(r'<script id="clip-(\w+)" type="audio/\w+">.*?</script>',rep,s,flags=re.S)
missing=set(files)-done; assert not missing,missing
# credits comment: replace both comment blocks (recorded list + Pluck licence)
a=s.index('<!-- 0.8.4 · Recorded sounds'); b=s.index('-->',s.index('<!-- Other clips: adaptations of Pluck'))+3
s=s[:a]+'''<!-- 0.8.4 · All sound is recorded, nothing is synthesized in code. CC0 (public domain):
  clip-shore: Tsorthan Grove, "Harmony in the Mists" (opengameart.org/content/harmony-in-the-mists), loop version, levelled to -18 LUFS, Opus 40 kbit/s.
  All other clips: Versilian Community Sample Library, VCSL (github.com/sgossner/VCSL, Sam Gossner and contributors):
  kalimba (Tanzania), hand chimes, slit drum, wine glass, Nepalese hand bell, mark trees.
  Trimmed, retuned to C-sharp major pentatonic to sit on the music's drone, low-passed and levelled.
-->'''+s[b:]
s=s.replace('<span class="val credit">Centurion_of_war, Kenney · CC0</span>','<span class="val credit">Tsorthan Grove, VCSL · CC0</span>',1)
# cue list without bloom
s=s.replace("const cueNames=['step','page','count','miss','start','level','promote','badge','bloom','stamp'];","const cueNames=['step','page','count','miss','start','level','promote','badge','stamp'];",1)
# pentatonic pitches so taps and Chip's voice never leave the key
old_nav="function navTick(index){playClip('page','effects',[.92,1,1.12,1.22][index]||1)}"
assert old_nav in s
s=s.replace(old_nav,"/* Steps of the C-sharp major pentatonic (0, 2, 4, 7 semitones), the key of the music. */\nconst PENTA=[1,1.1225,1.2599,1.4983,1.6818,2];\nfunction navTick(index){playClip('page','effects',PENTA[index]||1)}")
old_syl="  const inflection=/\\?/.test(word)?1.21:/[!.,]/.test(word)?.94:1.04;\n  return playClip(key,'speech',inflection*[1.07,1.19,1,1.12,.96][beat%5],delay);"
assert old_syl in s, 'syllable'
s=s.replace(old_syl,"  const step=[0,1,0,2,1][beat%5]+(/\\?/.test(word)?2:0);\n  return playClip(key,'speech',PENTA[Math.min(step,PENTA.length-1)]*(/[!.,]/.test(word)?.8409:1),delay);")
s=s.replace("   The WAVs adapt Pluck (Serhiy Storchaka, 2013). License included below. */","   All clips are recordings (VCSL and Harmony in the Mists, CC0); see the note above the clips. */",1)
open(html,'w',encoding='utf-8').write(s)
print('ok',len(done))
