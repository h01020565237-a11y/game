"""Bake original skinned game models into directional 2D atlases offline.
Requires Python, numpy, Pillow, C compiler. No rig is shipped to the QA client."""
import base64, pathlib, re, json, ctypes as C, subprocess, io, sys, tempfile, importlib.util
import numpy as np
from PIL import Image
root=pathlib.Path(__file__).resolve().parents[1]
heroes=['donggi','hyeongon','eunsuk','giseop','sanghun','gyeongsu','jaehan','jeongyong','gyeongchan','fallen_eunsuk','yungon','jiyoung','daegun']
lib=pathlib.Path(tempfile.gettempdir())/'hs-raster.so'
subprocess.run(['cc','-O3','-shared','-fPIC',str(root/'tools/raster.c'),'-o',str(lib),'-lm'],check=True)
r=C.CDLL(str(lib)).raster
r.argtypes=[C.c_int,C.c_int,C.c_void_p,C.c_void_p,C.c_void_p,C.c_void_p,C.c_void_p,C.c_int,C.c_int,C.c_int,C.c_int,C.c_void_p]
def arr(s,dtype):return np.frombuffer(base64.b64decode(s),dtype)
def ptr(a):return a.ctypes.data
for hero in (sys.argv[1:] or heroes):
 id={'fallen_eunsuk':'fallen','daegun':'daegeon'}.get(hero,hero)
 raw=(root.parent/'v29/models'/f'{id}.js').read_text()
 a=json.JSONDecoder().raw_decode(raw[raw.index(']={"mesh"')+2:])[0];d=a['mesh']
 v=arr(d['v'],np.float32).reshape(-1,3);n=arr(d['n'],np.float32).reshape(-1,3);uv=arr(d['uv'],np.float32);f=arr(d['f'],np.uint32)
 j=arr(d['j'],np.uint8).reshape(-1,4);w=arr(d['w'],np.float32).reshape(-1,4)
 tex=np.array(Image.open(io.BytesIO(base64.b64decode(d['tex'].split(',')[1]))).convert('RGB'))
 poses=[];vh=np.column_stack([v,np.ones(len(v),np.float32)])
 clips={k:arr(a['frames'][k]['b'],np.float32).reshape(-1,24,4,4).transpose(0,1,3,2) for k in ['idle','walk','run']}
 if hero=='donggi':
  spec=importlib.util.spec_from_file_location('donggi_gait',root/'tools/donggi-gait.py'); gait=importlib.util.module_from_spec(spec);spec.loader.exec_module(gait)
  refraw=(root.parent/'v29/models/giseop.js').read_text()
  ref=json.JSONDecoder().raw_decode(refraw[refraw.index(']={"mesh"')+2:])[0]
  def motion(data):return {k:arr(data['frames'][k]['b'],np.float32).reshape(-1,24,4,4).transpose(0,1,3,2) for k in ['idle','walk','run','attack','skill_kick','skill_cast']}
  frames=gait.corrected_gait(motion(a),motion(ref),v,w,j)
 else: frames=np.concatenate(list(clips.values()))
 for b in frames:
   mat=(b[j]*w[:,:,None,None]).sum(axis=1)
   p=np.einsum('nij,nj->ni',mat[:,:3],vh);nn=np.einsum('nij,nj->ni',mat[:,:3,:3],n)
   poses.append((p,nn))
 # Fit a single scale for every motion and direction; preserve foot anchor.
 # Use actual skinned bounds so tall hats and forward strides never crop.
 cloud=np.concatenate([p for p,_ in poses],axis=0)
 radius=np.hypot(cloud[:,0],cloud[:,2]);ymax=np.max(cloud[:,1]*.978148+radius*.207912);ymin=np.min(cloud[:,1]*.978148-radius*.207912)
 px=min(246/max(.1,ymax),116/max(.1,np.max(radius)),28/max(.01,-ymin)); ss=2; W,H=256*ss,320*ss
 for direction in range(8):
  ca,sa=np.cos(direction*np.pi/4),np.sin(direction*np.pi/4)
  rot=np.array([[ca,0,sa],[0,1,0],[-sa,0,ca]],np.float32)
  sheet=Image.new('RGBA',(1280,1600))
  for i,(p,nn) in enumerate(poses):
   t=p@rot.T;l=nn@rot.T;L=np.ascontiguousarray(.90+.27*np.maximum(0,(l@np.array([-.35,.8,.48],np.float32))/np.maximum(1e-7,np.linalg.norm(l,axis=1))),np.float32)
   q=np.ascontiguousarray(np.column_stack([(128+t[:,0]*px)*ss,(280-(t[:,1]*.978148-t[:,2]*.207912)*px)*ss,t[:,1]*.207912+t[:,2]*.978148]),np.float32)
   out=np.zeros((H,W,4),np.uint8)
   r(len(v),len(f),ptr(q),ptr(uv),ptr(L),ptr(f),ptr(tex),tex.shape[1],tex.shape[0],W,H,ptr(out))
   im=Image.fromarray(out).resize((256,320),Image.Resampling.LANCZOS)
   sheet.paste(im,((i%5)*256,(i//5)*320))
  sheet.save(root/'public/sprites-hd'/f'{hero}-{direction}.webp',quality=86,method=4)
 print(hero,len(poses),'frames x 8',flush=True)

