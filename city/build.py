"""Renders one version of the film.  python3 build.py wide-dark   (wide|tall)-(dark|light)"""
import sys,os,subprocess,numpy as np,cv2
from multiprocessing import Process
from playwright.sync_api import sync_playwright
from shot import page,grab,post
FPS=30; N=438; CUT=205; CRF={'wide-dark':40,'wide-light':40,'tall-dark':42,'tall-light':42}
def part(v,lo,hi):
    lay,th=v.split('-')
    with sync_playwright() as p:
        b,g=page(p,f't={th}&l={lay}&s=1.5')
        # the karts animate from their own history, so the clock runs in order with a short run-up
        for i in range(max(0,lo-12),hi):
            t=i/FPS
            if 0<i and t<1.1: continue
            if t>14.05: break
            im=grab(g,t)
            if i>=lo: cv2.imwrite(f'fr/{v}-{i:04d}.png',post(im,t,th=='dark')[...,::-1],[cv2.IMWRITE_PNG_COMPRESSION,1])
        b.close()
if __name__=='__main__':
    v=sys.argv[1]; os.makedirs('fr',exist_ok=True); srv=None
    if '--encode' not in sys.argv:
        ps=[Process(target=part,args=(v,0,CUT)),Process(target=part,args=(v,CUT,N))]; [p.start() for p in ps]; [p.join() for p in ps]
        assert all(p.exitcode==0 for p in ps)
    d=f'seq-{v}'; subprocess.run(['rm','-rf',d]); os.mkdir(d)
    for i in range(N):
        k=0 if i/FPS<1.1 else min(i,421); s=f'fr/{v}-{k:04d}.png'; assert os.path.exists(s),s; os.symlink('../'+s,f'{d}/{i:04d}.png')
    # -loop 1: plays once and stays on the last frame
    subprocess.run(['ffmpeg','-v','error','-y','-framerate',str(FPS),'-i',f'{d}/%04d.png','-vf','scale=out_color_matrix=bt709:out_range=full:flags=accurate_rnd+full_chroma_int,format=yuv420p10le','-color_range','pc','-colorspace','bt709','-color_primaries','bt709','-color_trc','iec61966-2-1','-c:v','libsvtav1','-crf',str(CRF[v]),'-preset','7','-g',str(N),'-svtav1-params','tune=0','-loop','1',f'{v}.avif'],check=True)
    print(v,os.path.getsize(f'{v}.avif'))
