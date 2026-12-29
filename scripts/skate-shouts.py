# Turns a flat reading by the free flite voice into a shout: higher and livelier pitch,
# longer vowels, a harder voice. Usage: shout.py outdir
import sys,subprocess,numpy as np,pyworld as pw,soundfile as sf
from scipy.signal import butter,sosfilt
out=sys.argv[1]
# name, voice, text, pitch factor, stretch, contour [(place 0..1, factor)]
LINES=[('fuck-1','rms','fuck!',1.75,1.25,[(0,.95),(.35,1.25),(1,.8)]),
('fuck-2','rms','oh, fuck!',1.6,1.15,[(0,.9),(.5,1.2),(.7,1.3),(1,.75)]),
('fuck-3','rms','what the fuck!',1.65,1.05,[(0,1.05),(.3,.95),(.65,1.35),(1,.8)]),
('fuck-4','rms','fuck, move!',1.7,1.08,[(0,1.25),(.35,1),(.6,1.3),(1,.75)]),
('watch-out','rms','watch out!',1.7,1.15,[(0,1),(.45,1.3),(1,.75)]),
('coming','rms','coming through!',1.6,1.05,[(0,1),(.5,1.25),(1,.85)])]
for name,voice,text,up,slow,line in LINES:
    subprocess.run(['flite','-voice',voice,'-t',text,'-o','raw.wav'],check=True)
    x,fs=sf.read('raw.wav');x=x.astype(np.float64)
    loud=np.where(np.abs(x)>.012)[0];x=x[max(0,loud[0]-300):loud[-1]+900]
    f0,t=pw.harvest(x,fs,f0_floor=60,f0_ceil=300);sp=pw.cheaptrick(x,f0,t,fs);ap=pw.d4c(x,f0,t,fs)
    n=len(f0);voiced=f0>0;med=np.median(f0[voiced])
    # Stretch voiced frames only, so consonants stay crisp.
    step=np.where(voiced,1/slow,1.0);pos=[0.0]
    while pos[-1]<n-1:pos.append(pos[-1]+step[int(pos[-1])])
    idx=np.clip(np.round(pos).astype(int),0,n-1);f0=f0[idx];sp=sp[idx];ap=ap[idx]
    k=np.linspace(0,1,len(f0));curve=np.interp(k,[a for a,_ in line],[b for _,b in line])
    rng=np.random.default_rng(7);shake=1+.012*np.convolve(rng.normal(size=len(f0)),np.ones(4)/2,'same')
    f0=np.where(f0>0,(med+(f0-med)*.6)*up*curve*shake,0)
    # A raised voice: formants a touch higher, more energy at 1.5 to 4 kHz.
    bins=sp.shape[1];hz=np.linspace(0,fs/2,bins);warp=np.clip(np.arange(bins)/1.06,0,bins-1);i=warp.astype(int)
    sp=sp[:,i];tilt=10**((9*np.exp(-((np.log2(np.maximum(hz,40)/2500))/.9)**2)-5*np.exp(-(hz/300)**2))/10);sp=np.ascontiguousarray(sp*tilt)
    y=pw.synthesize(f0,sp,np.ascontiguousarray(ap),fs)
    y=sosfilt(butter(2,140,'high',fs=fs,output='sos'),y)
    env=np.sqrt(np.convolve(y*y,np.ones(320)/320,'same'))+1e-3;y=y/env**.35;y/=np.abs(y).max();y=np.tanh(y*2.2)/np.tanh(2.2)*.92
    m=80;y[:m]*=np.linspace(0,1,m);y[-600:]*=np.linspace(1,0,600)
    sf.write(f'{out}/{name}.wav',y,fs)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f'{out}/{name}.wav','-ac','1','-b:a','40k','-map_metadata','-1',f'{out}/{name}.mp3'],check=True)
    print(name,round(len(y)/fs,2),'s f0',int(f0[f0>0].min()),int(f0.max()))
