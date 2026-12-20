"""Donggi QA gait: original mesh/texture, calibrated bone pivots and planted feet.
No mesh redesign; the lower-body gait is generated with two-bone IK.
"""
import numpy as np

def norm(v):
    return v / max(1e-8, np.linalg.norm(v))

def rotate_between(a,b):
    a,b=norm(a),norm(b)
    cross=np.cross(a,b); cos=np.dot(a,b)
    if cos>1-1e-8:return np.eye(3)
    k=np.array([[0,-cross[2],cross[1]],[cross[2],0,-cross[0]],[-cross[1],cross[0],0]])
    return np.eye(3)+k+k@k/max(1e-8,1+cos)

def rigid(rotation,rest,posed):
    m=np.eye(4);m[:3,:3]=rotation;m[:3,3]=posed-rotation@rest
    return m

def pivot(frames,parent,child):
    d=frames[:,child]-frames[:,parent]
    p,_,_,_=np.linalg.lstsq(d[:,:3,:3].reshape(-1,3),-d[:,:3,3].ravel(),rcond=None)
    return p

def corrected_gait(clips):
    all_frames=np.concatenate(list(clips.values()))
    joints={i:pivot(all_frames,p,i) for p,i in [(0,16),(16,17),(17,18),(18,19),(0,20),(20,21),(21,22),(22,23)]}
    result=[clips['idle'][0].copy()]
    for name,frames in [('walk',clips['walk']),('run',clips['run'])]:
        count=len(frames)
        for idx in range(count):
            t=idx/count
            root=np.eye(4);root[1,3]=-.033+.012*(1-np.cos(4*np.pi*t))*.5
            # Preserve the original arm/torso animation but remove the old root motion.
            b=root@np.linalg.inv(frames[idx,0])@frames[idx]
            b[0]=root
            for side,h in enumerate([16,20]):
                k,a,toe=h+1,h+2,h+3
                hip0,knee0,ankle0=joints[h],joints[k],joints[a]
                hip=hip0+root[:3,3]
                phase=(t+side*.5)%1
                # Stance: foot slides backward relative to root at ground level.
                # Swing: same foot smoothly advances and arcs only a little above floor.
                stance=.60 if name=='walk' else .52
                reach=.115 if name=='walk' else .145
                if phase<stance:
                    u=phase/stance; z=reach*(1-2*u); lift=0
                else:
                    u=(phase-stance)/(1-stance)
                    z=reach*(-1+2*(u*u*(3-2*u)))
                    lift=(.052 if name=='walk' else .085)*np.sin(np.pi*u)**2
                ankle=ankle0+np.array([0,lift,z])
                l1=np.linalg.norm(knee0-hip0);l2=np.linalg.norm(ankle0-knee0)
                axis=norm(ankle-hip);d=min(l1+l2-1e-4,np.linalg.norm(ankle-hip))
                ankle=hip+axis*d
                along=(l1*l1-l2*l2+d*d)/(2*d)
                bend=np.array([0.,0.,1.]);bend=norm(bend-axis*np.dot(bend,axis))
                knee=hip+axis*along+bend*np.sqrt(max(0,l1*l1-along*along))
                b[h]=rigid(rotate_between(knee0-hip0,knee-hip),hip0,hip)
                b[k]=rigid(rotate_between(ankle0-knee0,ankle-knee),knee0,knee)
                # Foot and toe stay flat to prevent grotesque heel inversion.
                b[a]=rigid(np.eye(3),ankle0,ankle)
                b[toe]=b[a]
            result.append(b.astype(np.float32))
    return result
