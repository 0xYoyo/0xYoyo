import sys,base64,io,time,numpy as np,cv2
from PIL import Image
from playwright.sync_api import sync_playwright
def ss(a,b,x):
    x=np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)
_m={}
def post(im,t,dark,glow=1):
    "glow, then let the picture melt into the page at its edges while the city is up"
    page=(13,17,23) if dark else (255,255,255); a=float(ss(1.4,3.2,t))
    if a<=0: return im
    f=im.astype(np.float32); H,W=f.shape[:2]
    if dark:
        s=cv2.resize(np.maximum(0,f-95),(W//4,H//4),interpolation=cv2.INTER_AREA); g=cv2.GaussianBlur(s,(0,0),3)*.42+cv2.GaussianBlur(s,(0,0),13)*.38; f+=cv2.resize(g,(W,H))*a*glow
    if (H,W) not in _m:
        e=lambda n:np.clip(np.minimum(np.arange(n)+.5,n-.5-np.arange(n))/(H*.075),0,1); m=np.outer(e(H)**.8,e(W)**.8); _m[H,W]=(m*m*(3-2*m)).astype(np.float32)[...,None]
    m=1-(1-_m[H,W])*a; return np.clip(f*m+np.array(page,np.float32)*(1-m)+.5,0,255).astype(np.uint8)
def page(p,q,port=8127):
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(); g.on('pageerror',lambda e:print('ERR',str(e)[:600])); g.on('console',lambda m:print('LOG',m.text[:700]) if m.type=='error' else None)
    g.goto(f'http://localhost:{port}/city.html?'+q); g.wait_for_function('window.ok',timeout=120000); return b,g
def grab(g,t): return np.asarray(Image.open(io.BytesIO(base64.b64decode(g.evaluate(f"(draw({t}),document.querySelector('canvas').toDataURL('image/png').split(',')[1])")))).convert('RGB'))
if __name__=='__main__':
    q=sys.argv[1]; ts=[float(x) for x in sys.argv[2].split(',')]; n=int(sys.argv[3]) if len(sys.argv)>3 else 3
    with sync_playwright() as p:
        b,g=page(p,q); im=[post(grab(g,t),t,'light' not in q) for t in ts]; b.close()
    im+=[im[0]*0]*(-len(im)%n); Image.fromarray(np.vstack([np.hstack(im[i:i+n]) for i in range(0,len(im),n)])).save(sys.argv[4] if len(sys.argv)>4 else 't.png')
