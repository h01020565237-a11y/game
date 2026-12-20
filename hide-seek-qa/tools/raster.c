// Offline texture-mapped rasterizer for original user rig poses.
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
void raster(int N,int F,const float*p,const float*uv,const float*lit,const uint32_t*f,const uint8_t*tex,int tw,int th,int W,int H,uint8_t*out){
 float *dep=malloc(W*H*sizeof(float));for(int i=0;i<W*H;i++)dep[i]=-1e10;
 for(int fi=0;fi<F;fi+=3){
  int a=f[fi],b=f[fi+1],c=f[fi+2];float ax=p[3*a],ay=p[3*a+1],az=p[3*a+2],bx=p[3*b],by=p[3*b+1],bz=p[3*b+2],cx=p[3*c],cy=p[3*c+1],cz=p[3*c+2];
  float det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(fabsf(det)<1e-7)continue;
  int x0=fmaxf(0,ceilf(fminf(ax,fminf(bx,cx))-.5)),x1=fminf(W-1,floorf(fmaxf(ax,fmaxf(bx,cx))-.5));
  int y0=fmaxf(0,ceilf(fminf(ay,fminf(by,cy))-.5)),y1=fminf(H-1,floorf(fmaxf(ay,fmaxf(by,cy))-.5));
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){
   float u=((by-cy)*(x+.5f-cx)+(cx-bx)*(y+.5f-cy))/det,v=((cy-ay)*(x+.5f-cx)+(ax-cx)*(y+.5f-cy))/det,w=1-u-v;if(u<0||v<0||w<0)continue;
   float z=u*az+v*bz+w*cz;int o=y*W+x;if(z<=dep[o])continue;dep[o]=z;
   float tx=fminf(tw-1,fmaxf(0,(u*uv[2*a]+v*uv[2*b]+w*uv[2*c])*(tw-1))),ty=fminf(th-1,fmaxf(0,(u*uv[2*a+1]+v*uv[2*b+1]+w*uv[2*c+1])*(th-1)));
   int ix=tx,iy=ty,jx=ix<tw-1?ix+1:ix,jy=iy<th-1?iy+1:iy;float s=tx-ix,t=ty-iy,L=u*lit[a]+v*lit[b]+w*lit[c];
   for(int k=0;k<3;k++){float A=tex[(iy*tw+ix)*3+k]*(1-s)+tex[(iy*tw+jx)*3+k]*s,B=tex[(jy*tw+ix)*3+k]*(1-s)+tex[(jy*tw+jx)*3+k]*s;out[o*4+k]=fminf(255,(A*(1-t)+B*t)*L+4);}
   out[o*4+3]=255;
  }
 }free(dep);
}
