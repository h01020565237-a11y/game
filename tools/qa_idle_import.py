from PIL import Image
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parents[1]
out=ROOT/'assets/qa-motion';out.mkdir(exist_ok=True)
def atlas(im,boxes,name):
    dest=Image.new('RGBA',(160,1280))
    for i,box in enumerate(boxes):
        cell=im.crop(box).convert('RGBA')
        alpha=cell.getchannel('A')
        b=alpha.point(lambda v:255 if v>96 else 0).getbbox()
        if not b: raise ValueError(name)
        cell=cell.crop(b)
        scale=min(140/cell.width,130/cell.height)
        cell=cell.resize((round(cell.width*scale),round(cell.height*scale)),Image.Resampling.LANCZOS)
        dest.alpha_composite(cell,((160-cell.width)//2,i*160+145-cell.height))
    dest.save(out/(name+'.webp'),quality=90,method=6)
for path in (ROOT/'assets/raid/hd-v1').glob('*-idle.webp'):
    if path.stem in ('bear-idle','summoner-idle'):continue
    im=Image.open(path).convert('RGBA')
    atlas(im,[(i%4*320,i//4*320,(i%4+1)*320,(i//4+1)*320) for i in range(8)],path.stem)
if len(sys.argv)>1:
    im=Image.open(sys.argv[1]);w,h=im.size
    atlas(im,[(round(i*w/8),0,round((i+1)*w/8),h) for i in [4,3,2,1,0,7,6,5]],'summoner-idle')
