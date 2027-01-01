"""Cuts the recorded sounds of the open city into three small files and writes down where each lies.

    python3 scripts/real-sounds.py <folder with the clones named below>

Everything used is CC0; authors and pages are in THIRD_PARTY_ASSETS.md. Needs numpy, scipy, ffmpeg.
Clones: KartikLabhshetwar/honk-saigon as honk, fouad1233/Open-World-Istanbul as istanbul, sgossner/VCSL as vcsl.
"""
import json,subprocess,sys
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfiltfilt
ROOT=Path(sys.argv[1]);OUT=Path(__file__).resolve().parent.parent/'src/audio/real';OUT.mkdir(parents=True,exist_ok=True)
H='honk/public/audio/sfx/';I='istanbul/public/sounds/';V='vcsl/'
EDGE,GAP=.1,.06
def read(path,sr):
    raw=subprocess.run(['ffmpeg','-v','error','-i',str(ROOT/path),'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(raw,'<f4').astype(float)
def level(x,sr):
    # Roughly what the ear makes of it: no rumble, a little more for what is sharp.
    y=sosfiltfilt(butter(2,120,'highpass',fs=sr,output='sos'),x);n=int(.12*sr)
    if len(y)<n:y=np.pad(y,(0,n-len(y)))
    e=np.convolve(y*y,np.ones(n)/n,'valid');return np.sqrt(e.max())
def turn(x,at,length,sr):
    """What already goes round without a seam: one turn, with a bit of the next on both sides."""
    a,n,e=round(at*sr),round(length*sr),int(EDGE*sr);one=np.take(x,np.arange(a,a+n),mode='clip')
    seam=np.corrcoef(np.take(x,range(a,a+e//2)),np.take(x,np.arange(a+n,a+n+e//2),mode='clip'))[0,1]
    return np.concatenate([one[-e:],one,one[:e]]),seam
def made(x,at,length,sr,fade=.6):
    """A stretch of street or rain, its end laid over its start."""
    a,n,f,e=round(at*sr),round(length*sr),round(fade*sr),int(EDGE*sr);w=np.linspace(0,np.pi/2,f);one=x[a:a+n].copy()
    one[:f]=one[:f]*np.sin(w)+x[a+n:a+n+f]*np.cos(w);return np.concatenate([one[-e:],one,one[:e]])
def hit(x,at,length,sr,fade=.05):
    y=x[round(at*sr):round((at+length)*sr)].copy();f=min(len(y)//2,round(fade*sr));y[-f:]*=np.linspace(1,0,f);return y
N='istanbul/public/sounds/real-'
def stalls(sr,long=12):
    """What a market does with its hands: a hot pan, cups, bags, a cleaver, steps. Nobody speaks; the murmur stays made up."""
    rng=np.random.default_rng(3);n=long*sr;out=np.zeros(n)
    def put(file,takes,times,loud):
        x=read(N+file+'.mp3',sr)
        for i,t in enumerate(times):
            a,l=takes[i%len(takes)];y=hit(x,a,l,sr);y=y*loud*rng.uniform(.6,1)/max(1e-6,level(y,sr));k=(int(t*sr)+np.arange(len(y)))%n;np.add.at(out,k,y)
    pan=made(read(N+'home-24k40.mp3',sr),.1,6,sr)[int(EDGE*sr):][:6*sr];pan=np.tile(pan,long//6)/level(pan,sr)
    out+=pan*.09*(1+.45*np.sin(np.arange(n)/n*2*np.pi*2))
    put('home-24k40',[(45.18667,1.9),(47.14667,2.05),(49.25667,1.09),(50.40821,1.87)],[.9,4.2,6.6,10.1],.06)
    put('home-24k40',[(15.9365,1.1),(17.1035,.96),(18.1245,.49),(20.24104,1.5)],[2.4,5.5,8.1,11.2],.1)
    put('fight',[(49.33609,.115),(49.51109,.17),(49.74109,.17),(49.97109,.17),(50.20109,.17)],[3.1,3.44,3.77,4.13,4.46,8.9,9.22,9.57,9.9],.13)
    put('near',[(4.05053,.297),(4.40753,.3),(4.76753,.242),(5.29403,.3),(5.65403,.28)],[1.3+.56*i for i in range(6)]+[6.9+.5*i for i in range(7)],.05)
    e=int(EDGE*sr);return np.concatenate([out[-e:],out,out[:e]])
# name: (file, kind, start, length, extra). kind o: goes round already, m: made to, h: heard once, s: see stalls.
# Nothing in which people can be understood: no place in these streets speaks like the one it was recorded in.
I4=[(800,.12,2.558562),(1392,2.96856,2.197625),(2159,5.45619,1.72325),(2970,7.46944,.72725),(4552,8.48669,.441531)]
DI=[(835,.12,2.146438),(1799,2.55644,1.667563),(2355,4.514,1.68175),(3109,6.48575,1.042188)]
SC=[(1742,.12,2.687094),(2720,3.09709,1.654219),(3953,5.04131,1.654562),(5542,6.98588,.692875)]
# These four all turn at 3,000 a minute on file; `mid` is the pace they were recorded at.
MO=[('idle',2.32,10.9),('low',2.16,21.3),('mid',2.88,26.7),('high',4.4,36.2)]
PACKS={
 'ride':(32000,56,{
  **{f'car{n}':(I+'i4.mp3','o',a,l,{'rpm':r}) for n,(r,a,l) in enumerate(I4)},
  **{f'van{n}':(I+'diesel.mp3','o',a,l,{'rpm':r}) for n,(r,a,l) in enumerate(DI)},
  **{f'scooter{n}':(I+'scooter.mp3','o',a,l,{'rpm':r}) for n,(r,a,l) in enumerate(SC)},
  **{f'moto{n}':(H+f'engine-{f}.mp3','o',.12,l,{'rpm':3000,'mid':round(m*120)}) for n,(f,l,m) in enumerate(MO)},
  'skid':(H+'skid.mp3','m',.4,2.6,{}),'rush':(H+'wind-ride.mp3','m',.5,4.5,{}),
  'horn-car':(H+'horn-skoda.mp3','h',0,.47,{}),'horn-moto':(H+'horn-simson.mp3','h',0,.64,{}),
  'horn-scooter':(H+'horn-jawa.mp3','h',0,.8,{}),'horn-van':(H+'horn.mp3','h',0,.72,{}),
  'horn-short':(H+'horn-alfa.mp3','h',0,.62,{}),'horn-mini':(I+'street.mp3','h',.12,.354906,{}),
  'metal0':(H+'crash-metal-1.mp3','h',0,.56,{}),'metal1':(H+'crash-metal-2.mp3','h',0,.61,{}),
  'plastic0':(H+'crash-plastic-1.mp3','h',0,.26,{}),'plastic1':(H+'crash-plastic-2.mp3','h',0,.33,{}),
  'debris':(H+'crash-debris.mp3','h',0,1.9,{}),'glass':(I+'real-near.mp3','h',98.35363,1.5,{}),
  'body':(H+'crash-body.mp3','h',0,.43,{}),'fist':(H+'bump.mp3','h',0,.35,{})}),
 'town':(24000,40,{
  'market':('','s',0,12,{}),
  'insects':(H+'ambience-insects.mp3','m',4,8,{}),
  'kinetic':(H+'scooter-kinetic.mp3','o',.12,4.4,{'rpm':3000}),'vespa':(H+'scooter-vespa.mp3','o',.12,3.92,{'rpm':3000}),
  **{f'drum{n}':(V+f'Membranophones/Struck Membranophones/Bass Drum 1/BDrumNew_hit_v{v}_rr{r}_Sum.wav','h',0,.75,{}) for n,(v,r) in enumerate([(5,1),(5,2),(7,1)])},
  **{f'rim{n}':(V+f'Idiophones/Struck Idiophones/Woodblock/wood_click_f_rr{n+1}.wav','h',0,.25,{}) for n in range(2)},
  **{f'skin{n}':(V+f'Membranophones/Struck Membranophones/Frame Drum/HDrumL_Hit_v3_rr{n+1}_Sum.wav','h',0,.6,{}) for n in range(2)},
  **{f'cymbal{n}':(V+f'Idiophones/Struck Idiophones/Clash Cymbals 1/cymbal_crash1_{f}.wav','h',0,l,{}) for n,(f,l) in enumerate([('mf1',1.1),('short1',.5)])},
  **{f'dog{n}':(I+'real-city-32k48.mp3','h',a,l,{}) for n,(a,l) in enumerate([(41.34459,.398),(42.45712,.8855),(43.40262,.4625),(44.34862,.353)])},
  **{f'cat{n}':(I+'real-city.mp3','h',a,l,{}) for n,(a,l) in enumerate([(6.5485,1.1785),(10.696,.947),(12.9765,.5605)])},
  **{f'bird{n}':(H+'ambience-birds.mp3','h',a,1.5,{}) for n,a in enumerate([5,12,26])},
  'rocket0':(H+'firework-1.mp3','h',0,2.9,{}),'rocket1':(H+'firework-2.mp3','h',0,1.9,{})}),
 'sky':(24000,40,{
  'drizzle':(H+'rain-light.mp3','m',2,9,{}),'pour':(H+'rain-heavy.mp3','m',2,9,{}),'gale':(H+'wind-howl.mp3','m',3,8,{}),'roof':(I+'real-wide-32k56.mp3','o',8.18,5.6,{}),
  'thunder0':(H+'thunder-near-2.mp3','h',0,6.5,{}),'thunder1':(H+'thunder-far-1.mp3','h',0,8.5,{})}),
}
takes={}
for pack,(sr,rate,sounds) in PACKS.items():
    all_,at,cache=[],0,{};quiet=np.zeros(int(GAP*sr));takes[pack]={}
    for name,(path,kind,a,l,more) in sounds.items():
        seam=None
        if kind!='s':
            if path not in cache:cache[path]=read(path,sr)
            x=cache[path]
            # Insects and birds are high: below them only the place where they were recorded is left.
            if 'insects' in path or 'birds' in path:x=sosfiltfilt(butter(6,1500,'highpass',fs=sr,output='sos'),x)
        if kind=='o':y,seam=turn(x,a,l,sr)
        elif kind=='s':y=stalls(sr,l)
        elif kind=='m':y=made(x,a,l,sr)
        else:
            if path.startswith('vcsl') or 'bump' in path:# Starts where the stroke does.
                a=max(0,np.argmax(abs(x)>.03*abs(x).max())/sr-.004)
            y=hit(x,a,l,sr,.4 if 'thunder' in name or 'bird' in name else .06)
        gain=min(.16/max(1e-6,level(y,sr)),.97/max(1e-6,abs(y).max()));y=y*gain
        edge=0 if kind=='h' else EDGE;all_+=[quiet,y]
        takes[pack][name]=[round(at+GAP+edge,5),round(len(y)/sr-2*edge,6),*([more] if more else [])]
        at+=GAP+len(y)/sr;print(f"{pack:5}{name:10}{len(y)/sr:6.2f} s  level {20*np.log10(level(y,sr)):6.1f} dB"+(f'  seam {seam:.3f}' if seam is not None else ''))
    pcm=np.concatenate([*all_,quiet,quiet]).astype('<f4').tobytes()
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(sr),'-ac','1','-i','-','-c:a','libmp3lame','-b:a',f'{rate}k','-map_metadata','-1',str(OUT/f'{pack}.mp3')],input=pcm,check=True)
    print(pack,round(at,1),'s',(OUT/f'{pack}.mp3').stat().st_size,'bytes')
(OUT/'takes.js').write_text('// Written by scripts/real-sounds.py. pack: {name: [start, length in seconds, {rpm of the recording, mid: where it belongs}]}\nexport default '+json.dumps(takes,separators=(',',':'))+';\n')
