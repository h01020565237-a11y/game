"""Import validated 4x2 neutral and 4x4 two-phase run images as aligned HD sprites."""
from PIL import Image
from pathlib import Path
import argparse
P=argparse.ArgumentParser()
P.add_argument('idle',type=Path)
P.add_argument('run',type=Path)
P.add_argument('--out',type=Path,default=Path('assets/qa-motion/hd-hyeongon'))
p=P.parse_args()
CELL=256
FOOT=235
HEIGHT=215
def make(src,cols,rows,frames,path):
    im=Image.open(src).convert('RGBA')
    if im.getchannel('A').getextrema()[0]>0:
        raise ValueError(f'No transparent background: {src}')
    atlas=Image.new('RGBA',(CELL*frames,CELL*8))
    for i in range(8*frames):
        c=i%cols;r=i//cols
        x0=round(c*im.width/cols);x1=round((c+1)*im.width/cols)
        y0=round(r*im.height/rows);y1=round((r+1)*im.height/rows)
        sub=im.crop((x0,y0,x1,y1))
        a=sub.getchannel('A')
        bounds=a.point(lambda x:255 if x>96 else 0).getbbox()
        if not bounds:raise ValueError(f'Missing frame {i}: {src}')
        l,t,r,b=bounds
        if l<2 or t<2 or r>sub.width-2 or b>sub.height-2:
            raise ValueError(f'Frame {i} touches cell edge; inspect manually')
        sub=sub.crop(bounds)
        scale=min((CELL-16)/sub.width,HEIGHT/sub.height)
        sub=sub.resize((round(sub.width*scale),round(sub.height*scale)),Image.Resampling.LANCZOS)
        x=(i%frames)*CELL+(CELL-sub.width)//2
        y=(i//frames)*CELL+FOOT-sub.height
        atlas.alpha_composite(sub,(x,y))
    path.parent.mkdir(parents=True,exist_ok=True)
    atlas.save(path,quality=94,method=5)
    print(path,atlas.size)
make(p.idle,4,2,1,p.out/'idle.webp')
make(p.run,4,4,2,p.out/'run.webp')
