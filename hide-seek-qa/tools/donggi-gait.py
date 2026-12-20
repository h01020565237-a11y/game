"""Retarget Giseop's actual locomotion to the original Donggi mesh.
The rigs use the same 24 joint hierarchy but have different bind lengths.
Never copy Giseop's vertex weights, body scale, translation matrices or texture.
"""
import numpy as np

PARENTS=[-1,0,1,2,3,4,5,5,3,8,9,10,3,12,13,14,0,16,17,18,0,20,21,22]
LIMBS={9:10,10:11,13:14,14:15,16:17,17:18,18:19,20:21,21:22,22:23}

def unit(v):return v/max(1e-9,np.linalg.norm(v))
def align(a,b):
 a,b=unit(a),unit(b);v=np.cross(a,b);d=np.dot(a,b)
 k=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]])
 return np.eye(3)+k+k@k/max(1e-8,1+d)

def pivots(frames):
 a=np.concatenate(list(frames.values()))
 out=[np.zeros(3)]
 for j,p in enumerate(PARENTS[1:],1):
  d=a[:,j]-a[:,p]
  out.append(np.linalg.lstsq(d[:,:3,:3].reshape(-1,3),-d[:,:3,3].ravel(),rcond=None)[0])
 return np.array(out)

def corrected_gait(clips,reference,vertices,weights,joints):
 target=pivots(clips);source=pivots(reference)
 # Scale root sway by the actual hip-to-ground proportion.
 src_scale=np.cbrt(np.linalg.det(reference['idle'][0,0,:3,:3]))
 dst_scale=np.cbrt(np.linalg.det(clips['idle'][0,0,:3,:3]))
 ratio=target[16,1]/(source[16,1]*src_scale)
 offsets={i:align(target[j]-target[i],source[j]-source[i]) for i,j in LIMBS.items()}
 result=[clips['idle'][0].copy()]
 vh=np.column_stack([vertices,np.ones(len(vertices),np.float32)])
 foot=(vertices[:,1]<.22)
 def floor(b):
  mat=(b[joints[foot]]*weights[foot,:,None,None]).sum(axis=1)
  return np.min(np.einsum('nij,nj->ni',mat[:,:3],vh[foot])[:,1])
 ground=floor(result[0])
 for name in ['walk','run']:
  for src in reference[name]:
   rot=src[:,:3,:3]/src_scale*dst_scale
   b=np.zeros((24,4,4));b[:,3,3]=1
   posed=np.zeros_like(target)
   b[0,:3,:3]=rot[0];b[0,:3,3]=src[0,:3,3]*ratio
   for j,p in enumerate(PARENTS[1:],1):
    posed[j]=b[p,:3,:3]@target[j]+b[p,:3,3]
    b[j,:3,:3]=rot[j]@offsets.get(j,np.eye(3))
    b[j,:3,3]=posed[j]-b[j,:3,:3]@target[j]
   # Anchor the lowest sole to the same ground plane as the idle pose.
   b[:,1,3]+=ground-floor(b)
   result.append(b.astype(np.float32))
 return result
