"""Generate the compatibility atlas from Donggi's corrected original-rig frames."""
from PIL import Image
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public'
sheet=Image.new('RGBA',(16*112,10*144))
ids=[0,0]+[1+i*14//4 for i in range(4)]+[15+i*10//6 for i in range(6)]+[15+i*10//4 for i in range(4)]+[0]*4
for direction in range(8):
    hd=Image.open(root/'sprites-hd'/f'donggi-{(-direction)%8}.webp').convert('RGBA')
    for i,src in enumerate(ids):
        cell=hd.crop((src%5*256,src//5*320,(src%5+1)*256,(src//5+1)*320)).resize((82,103),Image.Resampling.LANCZOS)
        dst=direction*20+i
        sheet.paste(cell,(dst%16*112+15,dst//16*144+26))
sheet.save(root/'sprites'/'donggi.webp',quality=88,method=4)
