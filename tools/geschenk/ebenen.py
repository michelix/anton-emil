# Zerlegt das Geschenkbild in Ebenen. python3 layers.py <Vorschau-Ordner> <Schriftdatei> <Originalbild>
import cv2,numpy as np,sys
from PIL import Image,ImageDraw,ImageFont,ImageFilter
S=sys.argv[1]; Q=sys.argv[3]; N=1254
src=Image.open(Q).convert('RGB')
A=np.array(src)
def poly(pts,k=4):
    m=Image.new('L',(N*k,N*k),0);ImageDraw.Draw(m).polygon([(x*k+k/2,y*k+k/2) for x,y in pts],fill=255);return m.resize((N,N),Image.LANCZOS)
def rr(b,r,k=4):
    m=Image.new('L',(N*k,N*k),0);ImageDraw.Draw(m).rounded_rectangle([v*k for v in b],r*k,fill=255);return m.resize((N,N),Image.LANCZOS)
# --- Farben wie im Comic: goldenes Papier mit weißen Sternen statt rot mit goldenen
P=[(365,685),(364,600),(372,585),(393,571),(413,565),(428,570),(434,571),(445,561),(460,557),(471,559),(468,543),(473,525),(485,508),(491,487),(502,472),(511,467),(522,465),(543,470),(567,486),(590,511),(607,532),(613,531),(637,534),(657,531),(665,534),(683,511),(703,489),(727,471),(750,463),(761,464),(770,469),(782,483),(791,505),(805,521),(811,538),(807,553),(802,562),(817,562),(830,565),(837,569),(850,565),(867,564),(887,571),(900,585),(905,598),(902,683),(847,691.5),(450,692.5),(376,688)]
lim=lambda v,a,b:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
f=A.astype(np.float32); R=f[...,0]; mx=f.max(2); sat=1-f.min(2)/np.maximum(mx,1); gr=f[...,1]/np.maximum(R,1)
raum=np.maximum(np.array(poly(P)),np.array(poly([(378,688),(891,688),(888,985),(840,1032),(640,1042),(452,1030),(382,990)])))/255.
B_=[[(433,573),(445,561),(460,555),(468,543),(473,522),(485,505),(500,470),(522,462),(545,468),(607,530),(665,530),(727,468),(750,460),(784,482),(806,520),(813,538),(803,560),(837,568),(812,579),(672,583),(600,583),(470,582)],
 [(604,578),(520,585),(505,597),(490,631),(535,619),(557,648),(575,614),(604,590)],[(668,578),(678,591),(700,600),(735,630),(759,679),(783,647),(818,662),(813,640),(796,611),(760,592),(720,581)],
 [(598,575),(681,575),(681,1045),(598,1045)],[(376,743),(452,757),(836,757),(890,741),(890,806),(836,826),(452,826),(376,806)]]
band=np.zeros((N,N),np.float32)
for b in B_: band=np.maximum(band,np.array(poly(b))/255.)
w=raum*lim(sat,.3,.55)*(1-band*lim(gr,.12,.28))
v=(mx/235.)[...,None]; st_=lim(gr,.3,.62)[...,None]
GOLD=np.array([246,164,24.]); WEISS=np.array([255,246,220.])
neu=np.clip(v**.85*(GOLD*(1-st_)+WEISS*st_)+np.maximum(0,v-.95)*60,0,255)
A=(neu*w[...,None]+f*(1-w[...,None])).astype(np.uint8)
# --- Schloss: Körper und Bügel ausschneiden
body=np.minimum(np.array(rr((535.5,731,740,1000),34)),np.array(rr((535.5,600,740,951.5),47)))
sh=Image.new('L',(N*4,N*4),0);d=ImageDraw.Draw(sh)
def arch(l,t,r,b,f):
    w=(r-l)/2; d.pieslice([l*4,t*4,r*4,(t+2*w)*4],180,360,fill=f); d.rectangle([l*4,(t+w)*4,r*4,b*4],fill=f)
arch(569.5,642.5,707.5,734,255); arch(602.5,673,674,734,0)
d.rounded_rectangle([630.5*4,638.5*4,646*4,676*4],12,fill=255)
sh=np.array(sh.resize((N,N),Image.LANCZOS))
# --- Geschenk ohne Schloss
C=A.copy()
hole=cv2.dilate((np.maximum(body,sh)>8).astype(np.uint8),np.ones((9,9),np.uint8))>0
hole[640:740,596:682]=True; hole[690:950,520:754]=True
F=A.copy()
for y in range(630,962):
    # Papier: links und rechts des Schlosses gespiegelt
    ax=520 if y>690 else 566; bx=753 if y>690 else 711
    for x in range(ax,600): F[y,x]=A[y,2*ax-x]
    for x in range(678,bx+1): F[y,x]=A[y,2*bx-x]
    # Schleifenband senkrecht
    if y<691: t=[606+((y-606)%68 if ((y-606)//68)%2==0 else 67-(y-606)%68)][0]; t=min(t,636) if t<637 else 636-(t-637)%28
    else:
        q=(y-958)%116; t=958+(q if q<58 else 115-q)
    F[y,596:682]=A[t,596:682]
sl=np.zeros((N,N),np.uint8); g=(F[...,2]>110); sl[912:964,518:588]=g[912:964,518:588]; sl[912:964,692:756]=g[912:964,692:756]
F=cv2.inpaint(F,cv2.dilate(sl*255,np.ones((5,5),np.uint8)),4,cv2.INPAINT_TELEA)
F[686:690,440:850]=np.where(hole[686:690,440:850,None],np.array([26,6,4]),F[686:690,440:850])
# Querband über dem senkrechten Band durchziehen
for y in range(752,830):
    pass
soft=cv2.GaussianBlur(hole.astype(np.float32),(0,0),3)[...,None]
C=(F*soft+A*(1-soft)).astype(np.uint8)
core=cv2.dilate((np.maximum(body,sh)>8).astype(np.uint8),np.ones((5,5),np.uint8))>0
C=np.where(core[...,None],F,C).astype(np.uint8)
# Papier dicht am Band glätten, wo die Spiegelung an der Schlosskante endet
for a,b in ((556,590),(690,724)):
    t=np.zeros((N,N),np.float32); t[914:970,a:b]=1; t=cv2.GaussianBlur(t,(0,0),2); t[:,597:682]=0; t=t[...,None]
    q=np.median(C[905:975,a:b].reshape(-1,3),axis=0)+cv2.GaussianBlur(np.random.default_rng(3).normal(0,14,(N,N)),(0,0),1.2)[...,None]
    C=np.clip(q*t+C*(1-t),0,255).astype(np.uint8)
# --- Deckel samt Schleife
lid=np.array(poly(P))
def sprite(rgb,a,b,f):
    im=Image.fromarray(np.dstack([rgb,a])).crop(b); im.save(f,quality=88,method=6); print(f,[round(v/N*100,3) for v in (b[0],b[1],b[2]-b[0],b[3]-b[1])])
sprite(C,lid,(356,456,914,700),'img/geschenk/deckel.webp')
# Bügel mit verlängerten Beinen, damit er aufspringen kann
SR=A.copy();SA=sh.copy()
for y in range(728,775): SR[y]=A[724]; SA[y]=sh[724]
sprite(SR,SA,(562,632,716,775),'img/geschenk/buegel.webp')
# Schlosskörper: Tasten hoch, darunter eine 0 statt des Schlüssellochs
B=A.copy(); m=np.zeros((N,N),np.uint8); m[768:906,574:702]=255; m[903:947,612:664]=255
tex=A.copy()
pl=cv2.inpaint(A[:,:,::-1].copy()[720:960,530:745],m[720:960,530:745],5,cv2.INPAINT_TELEA)[:,:,::-1]
rng=np.random.default_rng(2); n=cv2.GaussianBlur(rng.normal(0,14,(240,215)),(0,0),1.2)[...,None]
mm=m[720:960,530:745,None]>0
B[720:960,530:745]=np.where(mm,np.clip(pl+n,0,255),pl)
B[938:954,610:667]=A[938:954,553+120:553+177][:, ::-1] if False else np.repeat(A[938:954,608:609],57,1)
B[748:878,576:699]=A[771:901,576:699]
key=A[859:901,616:658].copy()
km=np.zeros(key.shape[:2],np.uint8); km[8:33,11:31]=255
key=cv2.inpaint(key.copy(),km,3,cv2.INPAINT_TELEA)
ki=Image.fromarray(key).resize((336,336),Image.LANCZOS); f=ImageFont.truetype(sys.argv[2],190)
ImageDraw.Draw(ki).text((166,166),'0',font=f,fill=(14,12,14),anchor='mm',stroke_width=4,stroke_fill=(14,12,14))
B[880:922,616:658]=np.array(ki.resize((42,42),Image.LANCZOS))
sprite(B,body,(530,726,745,958),'img/geschenk/schloss.webp')
# --- Kulisse mit offenem Geschenk
L=cv2.dilate((lid>4).astype(np.uint8),np.ones((9,9),np.uint8)); L[694:]=0
sm=cv2.resize(C,(N//4,N//4),interpolation=cv2.INTER_AREA); lm=(cv2.resize(L,(N//4,N//4),interpolation=cv2.INTER_NEAREST)>0).astype(np.uint8)
lm=cv2.dilate(lm,np.ones((3,3),np.uint8)); lm[168:]|=lm[168:]
bx=lm.copy(); bx[170:195,86:230]=1
f0=cv2.inpaint(sm,bx,6,cv2.INPAINT_TELEA); f0=cv2.GaussianBlur(f0,(0,0),5); f0=cv2.resize(f0,(N,N),interpolation=cv2.INTER_CUBIC)
yy,xx=np.mgrid[0:N,0:N]; g=np.exp(-(((xx-635)/230.)**2+((yy-660)/130.)**2))[...,None]
f0=np.clip(f0*(1-.75*g)+np.array([255,222,130])*.75*g+cv2.GaussianBlur(rng.normal(0,16,(N,N)),(0,0),1)[...,None],0,255)
a=cv2.GaussianBlur(L.astype(np.float32),(0,0),1.5)[...,None]; a[694:]=0
O=(f0*a+C*(1-a)).astype(np.uint8)
im=Image.fromarray(O).resize((N*2,N*2),Image.LANCZOS); d=ImageDraw.Draw(im)
q=lambda p:[(x*2,y*2) for x,y in p]
R=[(379,690),(452,696),(838,696),(889,690),(834,662),(456,662)]
d.polygon(q(R),fill=(255,226,120))
for i in range(17): d.polygon(q([(452-i*0+i*3,696-i),(838-i*3,696-i),(834-i*3,664+i*.6),(456+i*3,664+i*.6)]),fill=(255,226+i,120+i*7))
d.line(q(R+R[:1]),fill=(40,12,4),width=7,joint='curve')
O=im.resize((N,N),Image.LANCZOS)
O.save('img/geschenk/wald.jpg',quality=85,progressive=True,optimize=True)
def show(l):
    c=O.convert('RGB').copy()
    for f,xy in l: s=Image.open(f'img/geschenk/{f}.webp').convert('RGBA'); c.paste(s,xy,s)
    return c.crop((330,430,940,1060))
o=Image.new('RGB',(1830,630)); 
o.paste(show([('deckel',(356,456)),('buegel',(562,632)),('schloss',(530,726))]),(0,0)); o.paste(show([('deckel',(356,456))]),(610,0)); o.paste(show([('buegel',(562,600)),('schloss',(530,726))]),(1220,0)); o.save(S+'/l.png')
