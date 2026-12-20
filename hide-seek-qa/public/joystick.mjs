// A large, floating thumb zone, separated from the viewport edge.
export function joystickVector(dx,dy,travel,dead=.11){let n=Math.hypot(dx,dy);if(!n||n<=travel*dead)return{x:0,z:0,px:0,py:0};const stick=Math.min(n,travel),power=Math.min(1,(n/travel-dead)/(1-dead));return{x:dx/n*power,z:dy/n*power,px:dx/n*stick,py:dy/n*stick}}
export function safeStickCenter(x,y,width,height,radius,edge=20){const clamp=(n,a,b)=>Math.min(Math.max(n,a),Math.max(a,b));return {x:clamp(x,radius+edge,width-radius-6),y:clamp(y,radius+6,height-radius-edge)}}
