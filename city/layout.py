"""Turns the list of repo names into a street map: where every name sits, and the outline of every letter."""
import json
from PIL import ImageFont
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
FONT='Inter-SemiBold.ttf'
R=json.load(open('repos.json'))
f=ImageFont.truetype(FONT,400)
tt=TTFont(FONT); gs=tt.getGlyphSet(); cm=tt.getBestCmap(); u=tt['head'].unitsPerEm
G={}
for c in sorted(set(''.join(R)+'YO')):
    p=DecomposingRecordingPen(gs); gs[cm[ord(c)]].draw(p); G[c]=[[o,[[round(q[0]/u,5),round(q[1]/u,5)] for q in a if q]] for o,a in p.value]
    # expand TrueType qCurveTo with implied points
    out=[]
    for o,a in G[c]:
        if o=='qCurveTo':
            for i in range(len(a)-1):
                e=a[i+1] if i==len(a)-2 else [(a[i][0]+a[i+1][0])/2,(a[i][1]+a[i+1][1])/2]; out.append(['Q',a[i],e])
        else: out.append([{'moveTo':'M','lineTo':'L','curveTo':'C','closePath':'Z','endPath':'Z'}[o]]+a)
    G[c]=out
def lay(W,H,S,lead):
    L=lambda s:f.getlength(s)/400*S
    sp=L('  '); rows=[[]]; w=0
    for n in R:
        l=L(n)
        if w+l>W and rows[-1]: rows.append([]); w=0
        rows[-1].append((n,l)); w+=l+sp
    y=(H-len(rows)*lead)/2; out=[]; asc=.96875
    for i,r in enumerate(rows):
        g=(W-sum(l for _,l in r))/max(1,len(r)-1) if i<len(rows)-1 else sp; x=0
        for n,l in r:
            out.append(dict(n=n,x=round(x-W/2,3),y=round(y+i*lead+S*asc-H/2,3),w=round(l,3),row=i,g=[round(L(n[:k]),3) for k in range(len(n))])); x+=l+g
    return dict(W=W,H=H,S=S,lead=lead,rows=len(rows),y0=y-H/2,words=out)
# some glyphs cross over themselves by a hair at the tips; pinch those points together
def pinch(g):
    out=[]
    for o in g:
        if o[0]=='L' and out and out[-1][0]=='Q' and abs(o[1][1]-out[-1][-1][1])<1e-6 and abs(o[1][0]-out[-1][-1][0])<.03:
            out[-1][-1]=[(o[1][0]+out[-1][-1][0])/2,o[1][1]]; continue
        out.append(o)
    return out
if 'w' in G: G['w']=pinch(G['w'])
def fit(W,H,S,lead):
    "shrink the type until every name fits, so new repos just make the city denser"
    while True:
        d=lay(W,H,S,lead)
        if d['rows']*lead<=H: return d
        S*=.98; lead*=.98
json.dump(dict(glyphs=G,wide=fit(846,470,22,35),tall=fit(420,600,17,27.5)),open('layout.json','w'))
