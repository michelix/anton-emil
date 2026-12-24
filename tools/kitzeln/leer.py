from PIL import Image, ImageDraw, ImageFilter
import numpy as np, cv2
im=Image.open('/mnt/project-files/film/quelle/ebenen/gr_frei.png').convert('RGBA'); a=np.array(im).astype(np.float32); H,W=a.shape[:2]
m=Image.new('L',(W,H),0); d=ImageDraw.Draw(m)
# Augen+Brauen, Nase, Mund; Rand jeweils auf sauberem Fell
d.polygon([(262,318),(300,306),(352,322),(396,345),(420,330),(470,330),(500,318),(560,284),(622,300),(628,345),(604,378),(648,400),(600,428),(560,456),(500,452),(484,470),(486,500),(440,530),(440,592),(395,592),(395,530),(362,500),(372,478),(330,478),(292,458),(276,420),(262,370)],fill=255)
d.polygon([(262,524),(292,512),(312,530),(360,572),(420,584),(500,572),(560,545),(598,505),(600,484),(632,482),(668,518),(655,538),(632,535),(600,600),(560,650),(505,688),(440,690),(400,668),(360,618),(300,572),(268,552)],fill=255)
for x,y,r in[(520,455,26),(560,448,30),(598,440,30),(630,415,26),(350,482,24),(305,522,24),(305,490,26),(595,495,26),(272,560,20),(262,335,14),(515,302,14),(395,690,14),(640,395,18)]: d.ellipse([x-r,y-r,x+r,y+r],fill=255)
m=m.filter(ImageFilter.MaxFilter(5)); M=np.array(m)>0
rgb=a[...,:3].copy()
# harmonische Füllung (mehrstufig)
def fill(img,M):
    h,w=M.shape
    if min(h,w)>24:
        k=~M; w2,h2=(w+1)//2,(h+1)//2
        num=cv2.resize(img*k[...,None],(w2,h2),interpolation=cv2.INTER_AREA); den=cv2.resize(k.astype(np.float32),(w2,h2),interpolation=cv2.INTER_AREA)
        small=num/np.maximum(den,1e-3)[...,None]; small=fill(small,den<.5)
        up=cv2.resize(small,(w,h),interpolation=cv2.INTER_LINEAR); img=np.where(M[...,None],up,img)
    for _ in range(300):
        b=cv2.blur(img,(3,3)); img=np.where(M[...,None],b,img)
    return img.astype(np.float32)
f=fill(rgb,M)
soft=np.array(m.filter(ImageFilter.GaussianBlur(4))).astype(np.float32)[...,None]/255
f=np.where(M[...,None],f,rgb)
out=np.dstack([f,a[...,3]]).clip(0,255).astype(np.uint8)
hsv=cv2.cvtColor(out[...,:3],cv2.COLOR_RGB2HSV_FULL).astype(np.float32); hue=hsv[...,0]; w=np.clip((hue-22)/8,0,1)*np.clip((62-hue)/10,0,1)*np.clip((hsv[...,1]-70)/60,0,1)
yy,xx=np.mgrid[0:H,0:W]; w*=((xx>190)&(xx<790)&(yy>190)&(yy<790)); hsv[...,0]=hue+w*4; hsv[...,1]*=1-.04*w
out[...,:3]=cv2.cvtColor(hsv.clip(0,255).astype(np.uint8),cv2.COLOR_HSV2RGB_FULL)
o=Image.fromarray(out); o.save('leer.png'); o.resize((858,int(H*.75)),Image.LANCZOS).save('grinch-leer.webp',quality=86)
bg=Image.new('RGB',(W,H),(60,110,190)); bg.paste(o,(0,0),o); bg.crop((60,40,940,800)).save('leer_v.png')
