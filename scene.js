// 街角大樓：戶外 → 大廳 → 商鋪 → 住宿空間 → 屋頂花園。五個頁面是五個鏡頭位置，換頁時鏡頭沿路線走過去。
// 純 WebGL2，不依賴任何外部函式庫。
const V = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
layout(location=2) in vec4 m0; layout(location=3) in vec4 m1; layout(location=4) in vec4 m2; layout(location=5) in vec4 m3;
layout(location=6) in vec4 c; layout(location=7) in vec3 s;
uniform mat4 uVP,uL; uniform float uFlip;
out vec3 w,N,l,ln,sz; out vec4 col; out vec4 sh;
void main(){ mat4 M=mat4(m0,m1,m2,m3); vec4 q=M*vec4(p,1.); w=q.xyz; N=normalize(mat3(M)*(n/(s*s)));
 l=p*s; ln=n; sz=s; col=c; sh=uL*q; vec4 r=q; if(uFlip>.5) r.y=-.5-r.y; gl_Position=uVP*r; }`;
const SKY = `
#define M(dusk,day) mix(dusk,day,uDay)
uniform float uDay; uniform vec3 uSun;
float h1(float x){return fract(sin(x*127.1)*43758.5);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*n2(p);p=p*2.03+7.1;a*=.5;}return r;}
float ring(float a,float s,float o){return mix(n1(a*s+o),n1((a-6.28319)*s+o),smoothstep(2.3,3.14159,a));} // 首尾相接的山稜線
vec3 haze(vec3 d){float g=.5+.5*dot(normalize(d.xz+1e-5),normalize(vec2(.8,-.45)));return mix(M(vec3(.20,.115,.16),vec3(.66,.78,.88)),M(vec3(.78,.36,.30),vec3(.98,.93,.84)),g*g);}
vec3 sky(vec3 d,int hills){
 float y=max(d.y,0.); vec3 h=haze(d);
 vec3 c=mix(h,M(vec3(.17,.10,.165),vec3(.40,.62,.86)),smoothstep(0.,.33,y)); c=mix(c,M(vec3(.055,.038,.075),vec3(.17,.38,.70)),smoothstep(.2,.88,y));
 float b=fbm(vec2(d.x*2.6-d.z*1.7,d.y*16.+d.z*1.2)); c=mix(c,M(c+h*.32,vec3(1.08,1.07,1.05)),.85*smoothstep(.46,.74,b)*smoothstep(.75,.12,y)*smoothstep(0.,.07,y));
 if(hills==1){float a=atan(d.x,-d.z);float k=.028+.05*ring(a,3.,24.)+.014*ring(a,11.,80.);float k2=.012+.03*ring(a,5.,50.)+.006*ring(a,27.,200.);
  c=mix(c,M(mix(h*.42,vec3(.12,.07,.11),.5),mix(h*.72,vec3(.36,.47,.54),.55)),smoothstep(.0025,-.0025,d.y-k)); c=mix(c,M(mix(h*.2,vec3(.07,.042,.07),.6),mix(h*.45,vec3(.20,.31,.29),.6)),smoothstep(.0025,-.0025,d.y-k2));}
 return c;}
// 玻璃看到的環境：天空、雲，靠近地平線處是街廓倒影
vec3 env(vec3 R){vec3 k=sky(R,1);float a=atan(R.x,-R.z),e=smoothstep(.15,.03,R.y+.09*n1(a*8.)-.03);return mix(k,M(vec3(.17,.09,.10),vec3(.52,.43,.36))*(.65+.6*n1(floor(a*26.))),e*.85);}`;
const F = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 w,N,l,ln,sz; in vec4 col; in vec4 sh; out vec4 o;
uniform vec3 uE; uniform float uTm; uniform sampler2DShadow uS; uniform float uFlip; uniform int uMode;
uniform vec3 uLp[NL],uLc[NL],uLa[NL],uLb[NL]; uniform float uLi[NL]; uniform int uMesh;
${SKY}
uniform sampler2DShadow uD; uniform float uDyn; uniform vec2 uTex;
float dyn(vec3 q,float nl){if(uDyn<.5)return 1.;float r=0.;for(int x=0;x<2;x++)for(int y=0;y<2;y++)r+=texture(uD,vec3(q.xy+(vec2(x,y)-.5)/2048.*1.3,q.z-.0007-.001*(1.-nl)));return r/4.;}
float shadow(float nl){vec3 q=sh.xyz*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.; float r=0.,b=.0006+.0024*(1.-nl);
 float an=hash(gl_FragCoord.xy)*6.283;for(int i=0;i<9;i++){float t=float(i),R=sqrt((t+.5)/9.)*2.1,A=t*2.39996+an;r+=texture(uS,vec3(q.xy+vec2(cos(A),sin(A))*R*uTex.x,q.z-b));}return min(r/9.,dyn(q,nl));}
void main(){
 if(uFlip>.5&&w.y<-.25)discard;
 vec3 n=normalize(N); int m=int(col.a+.5); vec3 a=col.rgb;
 vec3 sun=uSun; float nl=max(dot(n,sun),0.), s=nl>0.?shadow(nl):0.;
 // 面上的 2D 座標（公尺）
 vec3 al=abs(ln); vec2 u=al.x>.5?l.zy:al.y>.5?l.xz:l.xy; vec2 e=al.x>.5?sz.zy:al.y>.5?sz.xz:sz.xy; if(uMesh==1){e=vec2(2e4);if(al.y<.7)u=vec2(al.x>al.z?l.z:l.x,l.y);else u=l.xz;}
 if(uMode==2){ // 手繪
  vec2 d=(e*.5-abs(u))/max(fwidth(u),1e-5); float g=min(d.x,d.y)+1.3*(n2(w.xy*3.+w.zx*2.)-.5);
  float line=1.-smoothstep(.6,2.,g); vec2 f=gl_FragCoord.xy; float tone=.25+.75*nl*s; if(n.y>.5)tone=.5+.5*s;
  float wob=n2(f*.02)*5.; float h=smoothstep(.55,.95,sin((f.x+f.y+wob)*.75)); float h2=smoothstep(.55,.95,sin((f.x-f.y+wob)*.75));
  float ink=line*.85; ink=max(ink,h*.5*step(tone,.62)); ink=max(ink,h2*.5*step(tone,.3));
  ink*=.7+.5*n2(f*.35); vec3 wash=mix(vec3(.945,.93,.895),vec3(.74,.77,.80),(1.-tone)*.55); if(m==3)wash=vec3(.97,.86,.62);
  o=vec4(mix(wash,vec3(.13,.12,.16),ink),1.);return;}
 if(uMode==1||uMode==3){ // 模型／電繪日景
  vec3 b=uMode==1?(m==1||m==5?vec3(.74,.56,.38):vec3(.90,.885,.86)):a*(m==0?1.5:1.7); if(m==3)b=uMode==1?vec3(.93):vec3(1.,.82,.55); if(m==9)b=uMode==1?vec3(.62,.66,.70):vec3(.34,.50,.66);
  vec3 amb=mix(vec3(.30,.27,.27),vec3(.46,.50,.58),.5+.5*n.y); float ao=mix(.72,1.,smoothstep(0.,1.2,w.y));
  vec3 c=b*(amb*ao+vec3(1.,.92,.8)*nl*s*.95); if(uMode==3)c=mix(c,vec3(.80,.86,.90),1.-exp(-length(w-uE)*.006));
  o=vec4(pow(c,vec3(.92)),1.);return;}
 if(m==0||m==6){ // 清水混凝土：模板線、螺栓孔、水漬
  float g=.86+.28*fbm(u*1.7+col.r*30.)-.12*fbm(vec2(u.x*5.,u.y*.4)); vec2 c=u+e*.5; vec2 pn=vec2(1.8,.9);
  vec2 q=abs(fract(c/pn+.5)-.5)*pn; float jl=min(q.x,q.y); float aa=length(fwidth(u))+.004;
  if(m==0&&al.y<.5&&min(e.x,e.y)>.8){g*=1.-.32*smoothstep(aa+.006,.004,jl)*smoothstep(.12,.03,aa);
   vec2 t=abs(fract(c/pn*vec2(2.,1.))-.5)*pn/vec2(2.,1.); g*=1.-.45*smoothstep(.028,.018,length(t))*smoothstep(.05,.01,aa);}
  g=mix(g,1.02,.65*step(.7,a.r)); a*=g;}
 a*=M(vec3(.72,.75,.84)*(length(w.xz)>104.?.38:1.),vec3(1.));
 if(m==4)a*=.95+.1*fbm(u*2.3);
 if(m==1)a*=.75+.45*fbm(vec2(u.x*14.,u.y*1.2)+col.g*9.);
 vec3 amb=mix(M(vec3(.085,.052,.070),vec3(.25,.235,.215)),M(vec3(.23,.145,.20),vec3(.40,.47,.56)),.5+.5*n.y); 
 float ins=0.; vec3 lit=vec3(0.);
 for(int i=0;i<NL;i++){vec3 lo=step(uLa[i],w)*step(w,uLb[i]);float k=lo.x*lo.y*lo.z;if(k<.5)continue;ins=max(ins,uLi[i]);vec3 d=uLp[i]-w;float r=dot(d,d);
  float q=.25+.75*max(dot(n,d/sqrt(r)),0.); if(dot(n,d)<=0.)q=.16; lit+=a*mix(uLc[i],vec3(dot(uLc[i],vec3(.33))),.45*uDay)*M(1.25,uLi[i]*.78)*q/(1.+r*M(.22,.16));}
 bool inside=ins>.5;
 if(!inside&&uDay<.5&&w.x>-4.24&&w.x<4.54&&w.z>-7.9&&w.z<1.7&&w.y>17.8&&w.y<37.1){float k=hash(vec2(floor((w.y-11.5)/3.2),4.));lit+=a*mix(vec3(1.9,1.15,.60),vec3(1.7,1.35,.95),k)*(.55+.3*k);} // 傍晚：正面陽台各層都亮燈 if(inside)amb*=M(.42,.95);
 vec3 c=a*amb+a*M(vec3(1.55,.78,.60),vec3(1.36,1.24,1.04))*nl*s;
 c+=lit;
 float alpha=1.; bool paintm=m==10; bool glass=m==7||m==8||((m==9||m==3)&&!inside);
 if(glass){ vec3 v=normalize(w-uE); vec2 ce=floor(vec2((w.x*1.3+w.z)*.45,(w.y-11.5)/3.2)); vec3 j=vec3(hash(ce),hash(ce+3.7),hash(ce+8.1));
  vec3 R=normalize(reflect(v,n)+(j-.5)*.09); R.y=abs(R.y); float fr=pow(1.-max(dot(-v,n),0.),3.);
  vec3 gl=mix(M(vec3(.022,.016,.028),vec3(.05,.075,.10)),env(R)*M(1.,1.12),M(.18,.66)+M(.62,.32)*fr); // 白天：強烈反射天空、雲與街景
  gl+=uDay*vec3(1.,.95,.84)*(pow(max(dot(R,uSun),0.),70.)*1.5+pow(max(dot(R,uSun),0.),9.)*.16);
  if(m==9){ // 傍晚：每一間都亮燈，亮度、色溫與窗簾各自不同
   float fy=fract((w.y-11.5)/3.2), cu=smoothstep(.30,.36,abs(fract((w.x*1.3+w.z)*.45)-.5)); vec3 lampc=mix(vec3(1.45,.92,.48),vec3(1.35,1.12,.80),j.x)*(.62+.55*j.y); lampc*=mix(.72,1.12,fy)*(1.-.35*cu*step(.45,j.z));
   float wx=(fract((w.x*1.3+w.z)*.45)-.5)*1.75, hy=fy*3.2; // 窗內走動的人影
   if(j.z>.42&&w.y>11.5){float px=wx-sin(uTm*(.12+.16*j.x)+j.y*40.)*.62, hd=length(vec2(px,hy-1.60)), bd=max(abs(px)-.21+.10*smoothstep(1.2,1.45,hy),hy-1.43); lampc*=mix(1.,.30,smoothstep(.03,-.03,min(hd-.135,bd)));}
   gl=M(lampc+gl*.12,gl);}
  if(m==3)gl=M(col.rgb*1.5,gl+col.rgb*.10);
  if(m==8){alpha=M(.10,.34)+M(.45,.5)*fr+uDay*pow(max(dot(R,uSun),0.),70.)*.6;}
  c=gl;}
 else if(m==3||m==9)c=col.rgb*1.48;
 if(paintm){vec3 v=normalize(w-uE),R=normalize(reflect(v,n));vec3 up=vec3(R.x,abs(R.y),R.z);float fr=.045+.75*pow(1.-max(dot(-v,n),0.),4.);vec3 rf=R.y<-.02?M(vec3(.03),vec3(.16)):env(up);c=c*.92+rf*fr*M(1.1,1.)+M(vec3(.8,.42,.3),vec3(1.3,1.22,1.05))*s*pow(max(dot(R,sun),0.),140.)*1.6;} // 烤漆：亮面反射與高光
 if(m==11){o=vec4(.02,.02,.03,M(.42,.34)*smoothstep(.5,.10,length(l.xz/sz.xz))*.8);return;}
 float D=length(w-uE); c=mix(c,haze(w-uE)*M(.75,.96),(1.-exp(-D*M(.0032,.0026)))*(inside?.18:1.));
 c=c/(1.+c*.32); c=pow(c,vec3(.80)); float Y=dot(c,vec3(.3,.6,.1)); c=mix(c*M(vec3(.80,.74,.92),vec3(.90,.95,1.04)),c,smoothstep(.03,.46,Y)); o=vec4(c*mix(M(.74,.88),M(1.08,1.12),smoothstep(.0,.55,Y)),alpha);
}`;
const VQ = `#version 300 es
const vec2 q[3]=vec2[3](vec2(-1,-1),vec2(3,-1),vec2(-1,3)); out vec2 v; void main(){v=q[gl_VertexID];gl_Position=vec4(v,.99999,1);}`;
const FQ = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform mat4 uI; uniform vec3 uE; uniform float uFlip; uniform int uMode; uniform float uT; uniform sampler2D uR; uniform vec2 uRes; uniform float uWet;
${SKY}
void main(){ vec4 a=uI*vec4(v,1,1); vec3 d=normalize(a.xyz/a.w-uE); vec3 c;
 if(uMode==2){float g=n2(gl_FragCoord.xy*.5);o=vec4(vec3(.945,.93,.895)-g*.018,1);return;}
 if(uMode==1){o=vec4(mix(vec3(.80,.785,.77),vec3(.62,.60,.60),smoothstep(-.2,.7,d.y)),1);return;}
 if(uMode==3){vec3 k=mix(vec3(.93,.88,.82),vec3(.50,.66,.78),smoothstep(0.,.5,d.y));k=mix(k,vec3(.97),.6*smoothstep(.5,.75,fbm(d.xz/max(d.y,.05)*.6)));o=vec4(d.y<0.?vec3(.66,.72,.73):k,1);return;}
 if(uFlip>.5){d.y=-d.y;}
 if(d.y>0.||uFlip>.5){c=sky(vec3(d.x,abs(d.y),d.z),1);}
 else { // 雨後的柏油路面：積水處映出燈光
  float t=(-.25-uE.y)/d.y; vec3 p=uE+d*t; float f=exp(-t*.02), g=n2(p.xz*9.), wet=M(smoothstep(.40,.62,fbm(p.xz*.22+3.)),0.);
  vec2 r=vec2(n2(p.xz*3.+uT*.12)-.5,n2(p.xz*5.-uT*.1)-.5)*M(mix(1.,.25,wet),0.);
  vec3 base=M(vec3(.050,.040,.052),vec3(.235,.24,.25))*(.80+.25*g*f+.3*fbm(p.xz*.35)); float fr=M(mix(.10,.62,wet),.10)*(.35+.65*pow(1.-abs(d.y),2.));
  vec3 R=uWet>.5?pow(texture(uR,clamp(gl_FragCoord.xy/uRes+vec2(r.x*.02,r.y*.06)*(f*.9+.1),.002,.998)).rgb,vec3(1.25)):haze(d)*.5;
  float far=smoothstep(92.,125.,length(p.xz)); vec2 ce=floor(p.xz/vec2(3.4,2.6)); float hh=hash(ce); vec2 ci=fract(p.xz/vec2(3.4,2.6))-.5;
  float gr=hash(floor(p.xz/17.)); vec3 night=vec3(.045,.030,.042)*(.6+.9*hash(floor(p.xz/11.)))+vec3(1.,.70,.42)*step(.90,hh)*smoothstep(.34,.12,length(ci))*(.35+.9*fract(hh*91.))*.75; vec3 town=mix(vec3(.58,.54,.50)*(.7+.5*hh)*(1.-.35*step(.36,max(abs(ci.x),abs(ci.y)))),vec3(.26,.36,.20),step(.74,gr)); town=M(night,town);
  c=mix(pow(base,vec3(.8))+R*fr,pow(town,vec3(.8)),far); vec3 hz=haze(d);c=mix(c,M(pow(hz*.6,vec3(.8)),pow(hz/(1.+hz*.32),vec3(.8))),1.-exp(-t*.0034)); o=vec4(c,1);return;}
 c=c/(1.+c*.30); o=vec4(pow(c,vec3(.79))*M(1.,1.05)+(hash(gl_FragCoord.xy)-.5)*.010,1);}`;
const LIN=`float lin(float z){return 2.*.08*400./(400.+.08-(z*2.-1.)*(400.-.08));}`;
const FAO=`#version 300 es
precision highp float; precision highp sampler2D; in vec2 v; out vec4 o; uniform sampler2D uZ; uniform vec2 uT,uRes;
${LIN}
vec3 P(vec2 u){float z=lin(textureLod(uZ,u,0.).r);return vec3((u*2.-1.)*uT*z,z);}
void main(){vec2 u=v*.5+.5;vec3 p=P(u);if(p.z>300.){o=vec4(1);return;}vec2 e=1.5/uRes;vec3 dx1=P(u+vec2(e.x,0))-p,dx2=p-P(u-vec2(e.x,0)),dy1=P(u+vec2(0,e.y))-p,dy2=p-P(u-vec2(0,e.y));
 vec3 n=normalize(cross(abs(dy1.z)<abs(dy2.z)?dy1:dy2,abs(dx1.z)<abs(dx2.z)?dx1:dx2)); if(n.z>0.)n=-n;
 float an=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,R=mix(.55,2.2,smoothstep(6.,70.,p.z)),ao=0.;
 for(int i=0;i<12;i++){float t=(float(i)+.5)/12.,A=float(i)*2.39996+an;vec2 q=u+vec2(cos(A),sin(A))*t*R/(uT*p.z)*.5;vec3 d=P(q)-p;float l=length(d);ao+=max(dot(d/max(l,1e-4),n)-.12,0.)*smoothstep(R*1.8,R*.3,l);}
 o=vec4(vec3(clamp(1.-ao/12.*2.4,0.,1.)),1.);}`;
const FC=`#version 300 es
precision highp float; precision highp sampler2D; in vec2 v; out vec4 o; uniform sampler2D uC,uA,uZ; uniform vec2 uRes; uniform float uDay;
${LIN}
void main(){vec2 u=v*.5+.5;vec3 c=textureLod(uC,u,0.).rgb;float z=lin(textureLod(uZ,u,0.).r),a=0.,w=0.;
 for(int x=-2;x<2;x++)for(int y=-2;y<2;y++){vec2 q=u+(vec2(x,y)+.5)*2./uRes;float k=1./(1e-3+abs(lin(textureLod(uZ,q,0.).r)-z)/z*24.+.03);a+=textureLod(uA,q,0.).r*k;w+=k;}
 a=mix(1.,a/w,smoothstep(230.,90.,z)); c*=mix(vec3(1.),mix(vec3(.30,.26,.30),vec3(1.),a),mix(.92,.88,uDay));
 vec3 b=vec3(0);for(int i=2;i<7;i++)b+=max(textureLod(uC,u,float(i)).rgb-mix(.50,.93,uDay),0.);c+=b*mix(.12,.08,uDay); // 燈光暈染
 vec2 q=v*vec2(.85,.9);c*=1.-.13*dot(q,q); o=vec4(c,1.);}`;
const FS = `#version 300 es
precision mediump float; void main(){}`;

const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
const persp=(f,a,n,z)=>{const t=1/Math.tan(f/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(z+n)/(n-z),-1,0,0,2*z*n/(n-z),0])};
const ortho=(w,h,n,f)=>new Float32Array([1/w,0,0,0,0,1/h,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
const look=(e,f)=>{const z=norm(f.map(x=>-x)),x=norm(cross([0,1,0],z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1])};
function inv(m){const a=Array.from(m),r=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  for(let i=0;i<4;i++){let p=i;for(let j=i;j<4;j++)if(Math.abs(a[j*4+i])>Math.abs(a[p*4+i]))p=j;
    for(let k=0;k<4;k++){[a[i*4+k],a[p*4+k]]=[a[p*4+k],a[i*4+k]];[r[i*4+k],r[p*4+k]]=[r[p*4+k],r[i*4+k]]}
    const d=a[i*4+i];for(let k=0;k<4;k++){a[i*4+k]/=d;r[i*4+k]/=d}
    for(let j=0;j<4;j++)if(j!==i){const f=a[j*4+i];for(let k=0;k<4;k++){a[j*4+k]-=f*a[i*4+k];r[j*4+k]-=f*r[i*4+k]}}}
  return new Float32Array(r)}
const rng=s=>()=>(s=(s*16807)%2147483647)/2147483647;

const WOOD=[.56,.36,.23],DARK=[.085,.076,.092],PAPER=[.80,.75,.70],WARM=[1,.76,.48],WHITE=[.80,.79,.77],KRAFT=[.66,.45,.29],CARD=[.64,.47,.33],GREY=[.42,.41,.40],STONE=[.40,.35,.34],GREEN=[.20,.34,.12];
function builder(){
  const d=[],t=[]; // d：方塊（矩陣16、顏色+材質4、尺寸3）；t：自由多面體三角形（位置3、法線3、顏色+材質4）
  const b=(x0,x1,y0,y1,z0,z1,c=WHITE,m=4)=>{const s=[x1-x0,y1-y0,z1-z0];d.push(s[0],0,0,0,0,s[1],0,0,0,0,s[2],0,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,1,...c,m,...s)};
  // 繞垂直軸旋轉的方塊：u 為寬度方向
  const ob=(x,y,z,w,h,dp,a,c=WHITE,m=4)=>{const C=Math.cos(a),S=Math.sin(a);d.push(w*C,0,-w*S,0,0,h,0,0,dp*S,0,dp*C,0,x,y,z,1,...c,m,w,h,dp)};
  const rod=(a,e,w,c,m,w2=w)=>{const v=sub(e,a),L=Math.hypot(...v),y=v.map(k=>k/L),x=norm(cross(Math.abs(y[0])<.9?[1,0,0]:[0,0,1],y)),z=cross(x,y);
    d.push(...x.map(k=>k*w),0,...v,0,...z.map(k=>k*w2),0,...a.map((k,i)=>(k+e[i])/2),1,...c,m,w,L,w2)};
  // 凸多邊形擠出：pts 是平面座標，map 把（平面座標、深度）轉成空間座標
  const ext=(pts,h0,h1,map,c,m)=>{const A=pts.map(p=>map(p,h0)),B=pts.map(p=>map(p,h1)),o=[0,1,2].map(i=>[...A,...B].reduce((n,p)=>n+p[i],0)/(2*pts.length));
    const tri=(p,q,r)=>{let n=norm(cross(sub(q,p),sub(r,p)));if(dot(n,sub(p,o))<0){n=n.map(k=>-k);[q,r]=[r,q]}for(const v of[p,q,r])t.push(...v,...n,...c,m)};
    for(let i=1;i<pts.length-1;i++){tri(A[0],A[i],A[i+1]);tri(B[0],B[i],B[i+1])}pts.forEach((_,i)=>{const j=(i+1)%pts.length;tri(A[i],A[j],B[j]);tri(A[i],B[j],B[i])})};
  const plan=(pts,y0,y1,c=WHITE,m=4)=>ext(pts,y0,y1,([x,z],y)=>[x,y,z],c,m),side=(pts,x0,x1,c=DARK,m=4)=>ext(pts,x0,x1,([z,y],x)=>[x,y,z],c,m);
  const gable=(x,z,w,dp,h,rh,a,c)=>{const C=Math.cos(a),S=Math.sin(a);ext([[-w/2,-.2],[w/2,-.2],[w/2,h],[0,h+rh],[-w/2,h]],-dp/2,dp/2,([u,y],v)=>[x+u*C+v*S,y,z-u*S+v*C],c,6)};
  const tree=(x,y,z,h,seed,leaf)=>{const r=rng(seed);const go=(p,dir,L,w,n)=>{const e=p.map((k,i)=>k+dir[i]*L);rod(p,e,w,[.13,.085,.08],5);
      if(leaf&&n<2)for(let i=0;i<20;i++){const q=e.map(k=>k+(r()-.5)*L*2.9),g=.7+r()*.7,k=norm([r()-.5,r()-.5,r()-.5]);rod(q,q.map((v,i)=>v+k[i]*h*.034),h*.026,GREEN.map((v,j)=>v*g*(j===0?.8+r()*.5:1)),5,h*.004)}
      if(!n)return;const k=n>3?2:3;for(let i=0;i<k;i++){const a=r()*6.283,s=.45+r()*.4;go(e,norm([dir[0]+Math.cos(a)*s,dir[1]*.9+.18,dir[2]+Math.sin(a)*s]),L*(.68+r()*.16),w*.66,n-1)}};
    go([x,y,z],norm([.05,1,.03]),h*.28,h*.026,leaf?3:4)};
  const bush=(x0,x1,y,z0,z1,h,n,r)=>{for(let i=0;i<n;i++){const p=[x0+r()*(x1-x0),y+r()*h*.8,z0+r()*(z1-z0)],k=norm([r()-.5,r()*.8,r()-.5]),g=.6+r()*.9;rod(p,p.map((v,j)=>v+k[j]*.26),.10,[GREEN[0]*g+(r()>.9?.25:0),GREEN[1]*g,GREEN[2]*g+(r()>.9?.08:0)],5,.016)}};
  const T=[],pane=(p,q)=>{const n=norm([q[1]-p[1],0,-(q[0]-p[0])].map((v,i)=>i===1?0:v)),o=n[2]<-.2||n[0]<-.99&&0?n.map(k=>-k):n,A=[p[0],p[2],p[1]],B=[q[0],p[2],q[1]],C=[q[0],p[3],q[1]],D=[p[0],p[3],p[1]];const tri=(a,b,c)=>{if(dot(cross(sub(b,a),sub(c,a)),o)<0)[b,c]=[c,b];for(const v of[a,b,c])T.push(...v,...o,.8,.9,1,8)};tri(A,B,C);tri(A,C,D)};
  // 平滑曲面：f(u,v) 回傳座標，out 指出外側方向
  const surf=(f,nu,nv,out,c,m)=>{const V=(i,j)=>{const u=i/nu,v=j/nv,e=.004,a=sub(f(Math.min(1,u+e),v),f(Math.max(0,u-e),v)),g=sub(f(u,Math.min(1,v+e)),f(u,Math.max(0,v-e)));let n=cross(a,g);const l=Math.hypot(...n)||1;n=n.map(k=>k/l);if(dot(n,out)<0)n=n.map(k=>-k);return[f(u,v),n]};for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const q=[V(i,j),V(i+1,j),V(i+1,j+1),V(i,j+1)];for(let[a,g,k]of[[0,1,2],[0,2,3]]){if(dot(cross(sub(q[g][0],q[a][0]),sub(q[k][0],q[a][0])),out)<0)[g,k]=[k,g];for(const z of[a,g,k])t.push(...q[z][0],...q[z][1],...c,m)}}};
  return{T,pane,surf,d,t,b,ob,rod,ext,plan,side,gable,tree,bush}}
const FL=k=>11.5+3.2*k,ROOF=37.5; // 樓層高度、屋頂花園高度
function tower(){
  const B=builder(),{T,pane,surf,d,t,b,ob,rod,ext,plan,side,gable,tree,bush}=B,r=rng(7),pick=a=>a[r()*a.length|0],lamp=k=>WARM.map((v,i)=>v*k*(i===2?.8+r()*.3:1));
  /* ---- 街道 ---- */
  const blocks=[[[-8,3.6],[5.4,5.6],[24,-26],[24,-29],[-8,-29]],[[-14,4],[-14,-72],[-110,-72],[-110,4]],[[17.5,12.4],[62,-64],[120,-64],[120,12.4]],[[-8,-35],[28,-35],[45,-66],[-8,-66]],[[-110,19],[-4,19],[-4,100],[-110,100]],[[13,24],[120,24],[120,100],[13,100]]];
  blocks.forEach((p,i)=>plan(p,-.6,i?-.05:0,i?[.44,.42,.40]:GREY,6));
  const mark=(x,z,w,l,a,c=[.86,.85,.82])=>ob(x,-.235,z,w,.02,l,a,c,4),zebra=(x,z,n,a,l=3)=>{const C=Math.cos(a),S=Math.sin(a);for(let i=0;i<n;i++){const k=(i-(n-1)/2)*.95;mark(x+k*C,z-k*S,.48,l,a)}};
  zebra(-11,1.4,6,0);zebra(-11,21.4,0,0);zebra(4.5,14.8,0,0);zebra(-6.6,11.8,12,Math.PI/2);zebra(11.8,7.4,11,-.53);zebra(7.6,13.4,10,Math.PI/2+.1,3);zebra(4.5,22,14,0,3);
  for(let i=0;i<14;i++){mark(-16-i*5,11.6,.16,2.6,Math.PI/2);mark(24+i*5,18,.16,2.6,Math.PI/2)}
  const RA=Math.atan2(19,32.5),ux=Math.sin(RA),uz=-Math.cos(RA); // 右側斜街
  for(let i=1;i<13;i++){const k=i*5.2;for(const o of[-3.2,0,3.2])mark(13+ux*k+o*.863,5+uz*k+o*.505,.15,o?2.4:4.6,-RA+Math.PI)}
  {const cx=17,cz=-2,C=Math.cos(-RA),S=Math.sin(-RA),w=9.4,l=8.4,Y=[.95,.72,.10],P=(u,v)=>[cx+u*C+v*S,-.304,cz-u*S+v*C];const L=(a,e)=>rod(P(...a),P(...e),.14,Y,4);const q=[[-w/2,-l/2],[w/2,-l/2],[w/2,l/2],[-w/2,l/2]];q.forEach((p,i)=>L(p,q[(i+1)%4]));
    for(let k=-w/2-l/2+1.6;k<w/2+l/2;k+=1.6)for(const s of[1,-1]){const pts=[];for(const v of[-l/2,l/2]){const u=(k-v)*1;if(Math.abs(u)<=w/2)pts.push([u*s,v])}for(const u of[-w/2,w/2]){const v=k-u;if(Math.abs(v)<l/2)pts.push([u*s,v])}if(pts.length>1)L(pts[0],pts[1])}}
  // 周邊街屋：牛皮紙色量體
  const inP=(p,x,z,g)=>{let ok=true,s=0;p.forEach((a,i)=>{const e=p[(i+1)%p.length],L=Math.hypot(e[0]-a[0],e[1]-a[1]),c=((e[0]-a[0])*(z-a[1])-(e[1]-a[1])*(x-a[0]))/L;if(!s)s=Math.sign(c);if(c*s<g)ok=false});return ok};
  blocks.slice(1).forEach((p,bi)=>{const a=bi===1?-RA:bi===2?0:(r()-.5)*.04;for(let i=-14;i<14;i++)for(let j=-14;j<14;j++){const cx=bi===1?40:p.reduce((n,q)=>n+q[0],0)/p.length,cz=bi===1?-10:p.reduce((n,q)=>n+q[1],0)/p.length,u=i*9.2+r()*1.4,v=j*9.6+r()*1.6,C=Math.cos(a),S=Math.sin(a),x=cx+u*C+v*S,z=cz-u*S+v*C,w=6.4+r()*2.2,dp=6.8+r()*2.2;if(!inP(p,x,z,4.6)||Math.hypot(x,z)>112)continue;
      const g=.8+r()*.4,c=CARD.map(k=>k*g),h=bi>2?4+r()*3.5:5+r()*6.5;if(r()>.45){gable(x,z,w,dp,h,1+r()*1.3,a+(r()>.5?Math.PI/2:0),c)}else{ob(x,h/2,z,w,h,dp,a,c,6);ob(x+C*(w/2-.1),h+.3,z-S*(w/2-.1),.2,.6,dp,a,c,6);ob(x-C*(w/2-.1),h+.3,z+S*(w/2-.1),.2,.6,dp,a,c,6);ob(x+S*(dp/2-.1),h+.3,z+C*(dp/2-.1),w,.6,.2,a,c,6);ob(x-S*(dp/2-.1),h+.3,z-C*(dp/2-.1),w,.6,.2,a,c,6);if(r()>.5)ob(x+(r()-.5)*2,h+1,z+(r()-.5)*2,2.6,2,2.4,a,c.map(k=>k*.85),6)}
      for(let f=0;f<h/3-.6;f++)for(const s of[1,-1])for(const o of[-.27,.22]){if(r()<.35)continue;const on=r()>.25;if(r()>.5)ob(x+C*w*o+S*s*dp/2,1.7+f*3,z-S*w*o+C*s*dp/2,1.15,1.25,.06,a,on?[.9,.7,.45]:[.05,.04,.05],on?9:7);else ob(x+C*s*w/2+S*dp*o,1.7+f*3,z-S*s*w/2+C*dp*o,.06,1.25,1.15,a,on?[.9,.7,.45]:[.05,.04,.05],on?9:7)}}});
  // 遠景城市
  for(let i=0;i<430;i++){const a=r()*6.283,R=112+r()*r()*230,x=Math.sin(a)*R,z=-Math.cos(a)*R,w=9+r()*14,h=4+r()*r()*r()*40,k=.6+r()*.5;ob(x,h/2,z,w,h,w*.8,-a,[.66*k,.62*k,.58*k],6);const n=2+r()*5|0;for(let j=0;j<n;j++){const u=(r()-.5)*w*.8,y=1.5+r()*(h-2.5),e=R-w*.4-.08;ob(Math.sin(a)*e+Math.cos(a)*u,y,-Math.cos(a)*e+Math.sin(a)*u,.8+r(),.8,.08,-a,lamp(.75),3)}}
  for(const[x,z]of[[-6.6,2.6],[6.8,.4],[13.6,-11.5],[20.2,-22.6],[-15,5],[19,11],[-5,20.2],[14,25.2]]){rod([x,-.1,z],[x,6,z],.13,DARK,2);b(x-.55,x+.55,5.95,6.12,z-.2,z+.2,WARM,3)}
  for(const[x,z,a]of[[-11.4,-9,0],[-10.6,-19,0]]){const C=Math.cos(a),S=Math.sin(a),c=pick([[.5,.46,.46],[.12,.10,.12],[.36,.13,.12]]);continue;ob(x,.3,z,1.8,.62,4.3,a,c,4);ob(x,.85,z,1.6,.55,2.3,a,[.05,.04,.05],7);for(const o of[-.6,.6]){ob(x+o*C+2.17*S,.35,z-o*S+2.17*C,.4,.16,.05,a,[1.2,1,.8],3);ob(x+o*C-2.17*S,.35,z-o*S-2.17*C,.4,.14,.05,a,[1,.12,.08],3)}}
  tree(-6.4,0,-12,7,31,true);tree(-6.4,0,-21,6.4,37,true);tree(9.6,0,-2.6,6.6,41,true);tree(16.6,0,-14.6,6.4,43,true);
  /* ---- 大樓外殼 ---- */
  const N=11,A=[4.75,-1.6],Z=[16.2,-23.2],P=k=>{const u=k/N,g=2.7*4*u*(1-u);return[A[0]+(Z[0]-A[0])*u+.885*g,A[1]+(Z[1]-A[1])*u+.465*g]};
  for(let i=0;i<N;i++){const p=P(i),q=P(i+1),L=Math.hypot(q[0]-p[0],q[1]-p[1])+.04,a=Math.atan2(-(q[1]-p[1]),q[0]-p[0]),nx=Math.sin(a),nz=Math.cos(a),mx=(p[0]+q[0])/2,mz=(p[1]+q[1])/2,at=(u,y,o,w,h,dp,c,m)=>ob(mx+Math.cos(a)*u+nx*o,y,mz-Math.sin(a)*u+nz*o,w,h,dp,a,c,m);
    const W=[null,[1.15,.35],[.5,.22],[.22,.5],[.32,0],[0,0],[0,.45],null,[.1,.2],null,[.05,.4]][i],big=i>3&&i<7,lo=big?.5:.95,hi=big?2.6:2.42; // 兩小窗、中央大橫窗、兩小窗
    if(!W)at(0,24.4,0,L,25.9,.42,WHITE,6);else{const[a0,a1]=W,ww=L-a0-a1,c=(a0-a1)/2;at(0,24.3,-.42,L,25.6,.08,[.9,.7,.45],9);if(a0)at(-L/2+a0/2,24.4,0,a0,25.9,.42,WHITE,6);if(a1)at(L/2-a1/2,24.4,0,a1,25.9,.42,WHITE,6);
      for(let f=0;f<=8;f++){const y0=f?FL(f-1)+hi:11.3,y1=f===8?37.4:FL(f)+lo;at(c,(y0+y1)/2,0,ww+.02,y1-y0,.42,WHITE,6);if(f<8){if(big&&i===5)at(0,FL(f)+(lo+hi)/2,-.3,.06,hi-lo,.08,WHITE,4)}}}
    at(0,37.7,0,L,.5,.3,WHITE,6);if(i<3)at(0,40.6,0,L,6.1,.42,WHITE,6);
    // 基座：牛皮紙色牆、白色柱、落地櫥窗
    at(0,5.75,-.5,L,11.5,.08,[.9,.7,.45],9);at(0,4.35,-.12,L,1.1,.34,KRAFT,6);at(0,.2,.08,L,.4,.75,WHITE,6);at(0,7.45,-.12,L,.9,.34,KRAFT,6);at(0,10.6,-.12,L,1.5,.34,KRAFT,6);for(const s of[-1,1])at(s*(L/2-.28),7.6,-.12,.56,7,.34,KRAFT,6);
    at(0,2.05,-.42,L-.1,3.3,.06,lamp(.8),3);at(0,2.05,-.34,.07,3.4,.1,DARK,2);
    if(i===2||i===6||i===9)at(-L/2,5.7,.22,.62,11.6,.8,WHITE,6);if(i===N-1)at(L/2,5.7,.22,.62,11.6,.8,WHITE,6)}
  // 船首：黑色折板、頂帽、白色陽台
  side([[.8,0],[.8,38],[-1.75,38],[-1.75,0]],4.55,5.33,DARK,6);
  {const e=P(3.6),L=Math.hypot(e[0]-A[0],e[1]-A[1]),ux=(e[0]-A[0])/L,uz=(e[1]-A[1])/L,on=([u,y],o)=>[A[0]+ux*u-uz*o,y,A[1]+uz*u+ux*o]; // 貼著弧形立面的折板：下段外擴、中段收腰、往上展開
    const K=[[0,.6],[6,1.1],[11.5,1.5],[16.5,3.1],[23,2.5],[30,2.3],[36,3.1],[40.5,5.3],[43.6,7.7]];for(let i=0;i<8;i++)ext([[-.25,K[i][0]],[K[i][1],K[i][0]],[K[i+1][1],K[i+1][0]],[-.25,K[i+1][0]]],.25,1.0,on,DARK,6);
    // 頂部是同一張連續曲面：前緣弧線向後傾、頂面沿縱向與橫向同時傾斜，尾端順接白牆與圍籬的高度
    const tb=.17,Y0=37.6,YE=43.5,HT=52.1,UE=7.75,X0=-4.65,X1=on([-.25,0],1)[0],ZC=on([-.25,0],1)[2],fz=y=>{const q=Math.min(1,Math.max(0,(y-Y0)/(HT-Y0)));return 3.1-3.5*Math.pow(q,1.75)},g=t=>{const q=Math.max(0,(t-tb)/(1-tb));return .55*(1-(3*q*q-2*q*q*q))+.45*Math.pow(1-q,1.35)},len=2.2-ZC+UE+.25;
    const hR=q=>YE+(HT-YE)*g(q),hL=q=>YE-.2+(HT-YE-1.5)*g(q),R=(q,y)=>{if(q<=tb){const z=fz(y);return[X1,y,z+(ZC-z)*q/tb]}const p=on([-.25+(q-tb)/(1-tb)*(UE+.25),y],1);return p},Lf=(q,y)=>{const z=fz(y);return[X0,y,z+(-8.7-z)*q]},crown=(q,v)=>.55*Math.sin(Math.PI*v)*(1-q),H=(q,v)=>hL(q)+(hR(q)-hL(q))*v+crown(q,v);
    const Q=u=>u<=.5?tb*u*2:tb+(1-tb)*(u-.5)*2;
    surf((u,v)=>{const q=Q(u),y=H(q,v),a=Lf(q,y),e=R(q,y),bow=.45*Math.sin(Math.PI*v)*(1-q)*(1-Math.min(1,q*4));return[a[0]+(e[0]-a[0])*v,y,a[2]+(e[2]-a[2])*v+bow]},40,16,[.1,1,.1],DARK,6); // 頂面
    surf((u,v)=>{const y=Y0+(H(0,v)-Y0)*u;return[X0+(X1-X0)*v,y,fz(y)+.45*Math.sin(Math.PI*v)*Math.min(1,u*3)]},22,16,[0,0,1],DARK,6); // 前緣
    surf((u,v)=>R(tb*u*.9999,Y0+(hR(tb*u)-Y0)*v),20,22,[1,0,0],DARK,6);surf((u,v)=>{const q=tb+(1-tb)*u,lo=43.45;return R(q,lo+(hR(q)-lo)*v)},20,8,[.7,0,.7],DARK,6); // 右側面，與下方折板同一平面
    surf((u,v)=>Lf(Q(u),Y0+(hL(Q(u))-Y0)*v),40,22,[-1,0,0],DARK,6);surf((u,v)=>{const a=Lf(1,Y0),e=R(1,Y0),y=Y0+(H(1,u)-Y0)*v;return[a[0]+(e[0]-a[0])*u,y,a[2]+(e[2]-a[2])*u]},6,4,[0,0,-1],DARK,6);
    b(X1-.3,X1-.05,38,49.4,ZC-.1,ZC+.2,DARK,6);
    plan([[X0,3.08],[X1,3.08],[X1,ZC],[X0,-8.6]],Y0-.14,Y0+.02,DARK,6)}
    side([[1.9,3.6],[1.9,46],[-1.6,46],[-1.6,3.6]],-4.65,-4.25,DARK,6);
  const deck=[[-4.25,-.4],[-3.5,1.95],[3.3,1.95],[4.55,.5],[4.55,-8],[-4.25,-8]];
  for(let k=2;k<=8;k++){plan(deck,FL(k)-.42,FL(k),WHITE,6);const e=k===8?0:.62;if(e){plan([[-4.2,-.2],[-3.45,1.98],[-3.35,1.88],[-4.1,-.25]],FL(k),FL(k)+.34,WHITE,4);b(-3.5,3.3,FL(k),FL(k)+.34,1.86,1.98,WHITE,4);plan([[3.3,1.98],[4.55,.55],[4.5,.42],[3.24,1.88]],FL(k),FL(k)+.34,WHITE,4)}
    if(k<8){const g0=FL(k)+.34,g1=FL(k)+2.78;pane([-4.15,-.2,g0,g1],[-3.4,1.93]);pane([-3.4,1.93,g0,g1],[3.27,1.93]);pane([3.27,1.93,g0,g1],[4.52,.5]);rod([-3.4,FL(k),1.8],[-3.4,FL(k)+2.8,1.8],.09,WHITE,4);rod([-.9,FL(k),1.85],[-.9,FL(k)+2.8,1.85],.09,WHITE,4);rod([3.2,FL(k),1.8],[3.2,FL(k)+2.8,1.8],.07,WHITE,4);
      if(k!==5){b(-4.2,4.5,FL(k),FL(k)+2.8,-8,-7.8,STONE,6);const on=true;b(-2.6,3,FL(k)+2.7,FL(k)+2.77,-6.4,-1,on?lamp(.95):[.1,.08,.09],on?3:4);if(on){b(-3.6,-1.4,FL(k)+.4,FL(k)+2.3,-7.79,-7.7,lamp(.5),3);b(.4,2.6,FL(k),FL(k)+.8,-5,-3.2,WOOD,1)}else b(-3.8,1.4,FL(k),FL(k)+2.75,.4,.5,[.34,.28,.29],4)}}}
  b(-4.25,4.55,3.7,4.6,-.4,.5,DARK,6);b(-4.25,4.55,FL(2)-1.1,FL(2)-.4,-.4,.75,DARK,6);for(const x of[-4.25,-.35,3.75])b(x,x+(x<-1||x>3?.8:.45),4.5,FL(2)-.9,-.3,.6,DARK,6);
  for(let i=1;i<5;i++)b(-4.25,4.55,4.6+i*2.55-.5,4.6+i*2.55,-.3,.55,DARK,6);b(-4,4.4,4.6,17,-.8,-.72,[.9,.7,.45],9);for(let i=0;i<5;i++)for(const x of[-3.4,.2])if(false)b(x,x+(x<0?2.95:3.4),4.65+i*2.55,6.6+i*2.55,-.7,-.66,lamp(.5+r()*.35),3);
  b(-4.6,-4.25,0,37.6,-24,-1.6,WHITE,6);for(let k=0;k<8;k++)for(let z=-22;z<-4;z+=3)b(-4.66,-4.6,FL(k)+1,FL(k)+2.3,z,z+1.3,[.9,.7,.45],9);b(-4.6,16.2,0,37.6,-24.2,-23.8,WHITE,6);
  /* ---- 大廳 ---- */
  b(-4.25,4.6,5.7,6.1,-12.3,-.4,[.50,.45,.44],4);b(-4.25,4.75,-.02,.02,-12.3,1,STONE,6);
  b(-4.25,-1.7,0,5.7,-.6,-.3,DARK,6);b(1.9,4.6,0,5.7,-.6,-.3,DARK,6);b(-1.7,1.9,3.5,5.7,-.6,-.3,DARK,6);b(4.4,4.65,0,5.7,-12.3,-.6,[.52,.46,.45],6);
  for(let z=-11.9;z<-.9;z+=.3)b(-4.25,-4.08,0,5.7,z,z+.14,WOOD,1);b(-4.3,-4.24,0,5.7,-12.3,-.6,[.2,.12,.09],1);
  b(-3.3,-2.3,0,1.08,-8.6,-4.6,KRAFT,6);b(-3.45,-2.15,1.08,1.16,-8.8,-4.4,DARK,4);b(-2.29,-2.24,.12,.18,-8.6,-4.6,WARM,3);b(-4.07,-4,1.7,3.1,-8,-5.2,WARM.map(k=>k*.75),3);
  for(let i=0;i<46;i++){const x=-2.9+r()*3.6,z=-10+r()*7.2,y=3.3+r()*1.7;rod([x,y+.55,z],[x,5.7,z],.012,DARK,2);b(x-.035,x+.035,y-.5,y+.55,z-.035,z+.035,lamp(1.05),3)}
  for(const[x,z]of[[1.9,-8.6],[1.9,-5.6]]){b(x,x+2.2,.18,.45,z,z+.9,[.36,.17,.15],4);b(x,x+2.2,.45,.85,z-.02+(z<-7?0:.72),z+.2+(z<-7?0:.72),[.36,.17,.15],4)}b(2.4,3.6,.3,.36,-7.2,-6.2,WOOD,1);b(2.9,3.1,0,.3,-6.8,-6.6,DARK,2);b(2.8,3.05,.36,.62,-6.8,-6.55,PAPER,4);
  b(1.6,4.2,.02,.03,-9,-4.4,[.42,.36,.34],6);b(-3.6,-3,0,.6,-3.4,-2.8,DARK,4);tree(-3.3,.55,-3.1,3,51,true);b(4.36,4.42,1.2,3.4,-9.4,-4,PAPER,4);
  // 大廳往商鋪的門洞
  b(-4.25,-1.3,0,5.7,-12.5,-12.2,[.52,.46,.45],6);b(2.9,9.2,0,5.7,-12.5,-12.2,[.52,.46,.45],6);b(-1.3,2.9,3.7,5.7,-12.5,-12.2,[.52,.46,.45],6);
  /* ---- 商鋪 ---- */
  b(-4.25,9.2,4.5,5,-20.6,-12.3,[.30,.25,.27],4);b(-4.25,9.2,-.02,.02,-20.6,-12.3,[.46,.40,.38],6);b(9,9.2,0,4.6,-20.6,-12.3,STONE,6);
  for(let z=-19.8;z<-12.6;z+=1.8)b(.2,1.4,4.42,4.5,z,z+.1,WARM,3);
  const shop=(s,z0,z1,c)=>{const X=s<0?-1.35:2.95,f=(a,e)=>s<0?[a,e]:[4.6-e-3+0,4.6-a-3+0];b(...(s<0?[X-.12,X]:[X,X+.12]),3,3.75,z0,z1,c,4);const g=s<0?X:X-.04;b(g,g+.04,3.2,3.55,z0+.8,z1-.8,WARM,3);for(const z of[z0,z1-.1])b(...(s<0?[X-.12,X]:[X,X+.12]),0,3,z,z+.1,DARK,2);
    const W=s<0?-4.2:8.9,I=s<0?1:-1,bx=(a,e,...o)=>b(Math.min(W+I*a,W+I*e),Math.max(W+I*a,W+I*e),...o);bx(0,.04,.3,2.9,z0+.2,z1-.2,WARM.map(k=>k*.5),3);
    for(let y=.5;y<2.8;y+=.58){bx(.04,.5,y,y+.05,z0+.15,z1-.15,WOOD,1);for(let z=z0+.3;z<z1-.4;){const w=.14+r()*.3,h=.18+r()*.26;if(r()>.18)bx(.12,.4,y+.05,y+.05+h,z,z+w,pick([PAPER,KRAFT,DARK,[.42,.17,.14],[.30,.36,.34],[.66,.46,.38]]),4);z+=w+.07+r()*.12}}
    const T=s<0?1.35:3.2;bx(T,T+.9,.82,.88,z0+.7,z1-.7,WOOD,1);bx(T+.08,T+.82,0,.82,z0+.8,z1-.8,s<0?PAPER:DARK,4);for(let z=z0+.9;z<z1-1;z+=.42)bx(T+.2,T+.2+.2+r()*.3,.88,.98+r()*.28,z,z+.26,pick([KRAFT,[.42,.17,.14],DARK,PAPER]),4)};
  shop(-1,-16.2,-12.7,[.30,.12,.11]);shop(-1,-20.2,-16.5,KRAFT);shop(1,-16.2,-12.7,DARK);shop(1,-20.2,-16.5,WHITE);
  for(const z of[-19,-17.8,-15,-13.8])for(const x of[4.7]){b(x,x+.36,.7,.75,z,z+.36,WOOD,1);b(x+.15,x+.2,0,.7,z+.15,z+.2,DARK,2)}
  for(const z of[-19.2,-18.2,-17.2,-15.2,-14.2,-13.4]){rod([-2.6,2.6,z],[-2.6,4.5,z],.012,DARK,2);b(-2.72,-2.48,2.4,2.62,z-.12,z+.12,WARM,3)}
  /* ---- 光井 ---- */
  b(-4.25,-1.36,0,5.2,-20.7,-20.4,STONE,6);b(2.96,9.2,0,5.2,-20.7,-20.4,STONE,6);b(-1.3,2.9,3.6,FL(5),-20.7,-20.4,STONE,6);b(-1.3,2.9,FL(5)+2.8,ROOF,-20.7,-20.4,STONE,6);
  b(-1.5,-1.3,0,ROOF,-23.8,-20.46,WHITE,6);b(2.9,3.1,0,ROOF,-23.8,-20.46,WHITE,6);b(-1.3,2.9,0,ROOF,-23.8,-23.6,WHITE,6);b(-1.3,2.9,-.02,.03,-23.8,-20.4,STONE,6);b(-1.3,2.9,33,33.2,-23.6,-20.4,WARM,3);
  for(let y=3.2;y<33;y+=1.6){b(-1.31,-1.26,y,y+.07,-23.5,-20.8,WARM,3);b(2.86,2.91,y,y+.07,-23.5,-20.8,WARM,3);b(-1.2,2.8,y+.8,y+.84,-23.61,-23.55,WARM.map(k=>k*.7),3)}
  /* ---- 住宿空間（八樓） ---- */
  const h=FL(5);b(-1.5,2.4,h-.3,h,-20.5,-8,[.34,.20,.18],4);b(-1.5,2.4,h+2.75,h+3,-20.5,-8,WHITE,4);for(const x of[-1.5,2.2]){b(x,x+.2,h,h+2.8,-20.5,-8,[.50,.42,.40],6);for(let z=-19;z<-9;z+=3.4){const e=x<0?x+.2:x-.04;b(e,e+.04,h,h+2.15,z,z+.95,WOOD,1);b(e,e+.05,h+1.9,h+2.1,z+1.5,z+1.62,WARM,3)}}
  b(-4.2,-.4,h,h+2.8,-8.1,-7.85,[.50,.42,.40],6);b(1.4,4.5,h,h+2.8,-8.1,-7.85,[.50,.42,.40],6);b(-.4,1.4,h+2.2,h+2.8,-8.1,-7.85,[.50,.42,.40],6);
  b(-4.2,4.5,h,h+.02,-7.85,.3,[.34,.21,.15],1);b(-4.24,-4.18,h,h+2.8,-7.85,-1.6,[.30,.18,.13],1);for(let z=-7.6;z<-2.2;z+=.9)b(-4.2,-4.1,h+.05,h+2.7,z,z+.84,WOOD,1);
  b(4.44,4.54,h,h+2.8,-8,-.5,[.55,.48,.46],6);
  b(-4.05,-1.75,h+.12,h+.42,-6,-3.7,WOOD,1);b(-3.98,-1.78,h+.42,h+.66,-5.95,-3.75,PAPER,4);b(-3.3,-1.74,h+.5,h+.71,-5.97,-3.73,[.36,.17,.15],4);for(const z of[-5.8,-4.75])b(-3.95,-3.5,h+.66,h+.86,z,z+.85,[.86,.8,.76],4);b(-4.1,-4,h+.3,h+1.4,-6.2,-3.5,DARK,4);
  for(const z of[-6.75,-3.3]){b(-4.05,-3.6,h,h+.5,z,z+.45,WOOD,1);b(-3.92,-3.72,h+.5,h+.62,z+.12,z+.32,DARK,2);b(-3.97,-3.67,h+.62,h+.92,z+.08,z+.38,WARM,3)}
  b(-3.2,1.6,h+.02,h+.035,-6.6,-2.6,[.46,.39,.36],6);b(3.6,4.44,h+.72,h+.78,-6.8,-3.6,WOOD,1);b(3.7,3.76,h,h+.72,-6.7,-6.64,DARK,2);b(3.7,3.76,h,h+.72,-3.8,-3.74,DARK,2);b(4.38,4.44,h+1.05,h+2.1,-6.3,-4.4,DARK,2);b(4.36,4.39,h+1.12,h+2.03,-6.2,-4.5,PAPER,4);b(3.8,4.1,h+.78,h+1.15,-4.3,-4,WARM,3);b(2.9,3.4,h+.42,h+.48,-5.5,-5,WOOD,1);b(2.9,2.95,h+.48,h+.95,-5.5,-5,WOOD,1);b(3.1,3.2,h,h+.42,-5.3,-5.2,DARK,2);
  ob(2.4,h+.3,-1.3,.95,.32,.9,.5,[.62,.42,.34],4);ob(2.18,h+.65,-1.7,.95,.6,.16,.5,[.62,.42,.34],4);b(.9,1.5,h+.42,h+.46,-1.3,-.7,DARK,4);b(1.17,1.23,h,h+.42,-1.03,-.97,DARK,2);b(1.08,1.22,h+.46,h+.62,-1.1,-.96,PAPER,4);
  for(const x of[-4,-3.75,-3.5,-3.25,3.4,3.65,3.9,4.15])b(x,x+.17,h+.05,h+2.72,.12+(x*4%1?.05:0),.3,[.62,.53,.50],4);b(-4.2,4.5,h+2.66,h+2.78,.08,.34,DARK,4);rod([-3.4,h+1,1.88],[3.3,h+1,1.88],.05,DARK,2);
  // 住家擺設：餐桌與晚餐、書架、電視、玩具、盆栽、吊燈
  b(-.75,1.05,h+.71,h+.76,-3.05,-2.05,WOOD,1);for(const x of[-.65,.9])for(const z of[-2.98,-2.17])b(x,x+.06,h,h+.71,z,z+.06,DARK,2);for(const[x,z]of[[-.4,-2.8],[.6,-2.8],[-.4,-2.35],[.6,-2.35]]){b(x-.12,x+.12,h+.76,h+.78,z-.12,z+.12,[.90,.88,.84],4);b(x-.07,x+.07,h+.78,h+.83,z-.07,z+.07,pick([[.62,.26,.14],[.36,.46,.18],[.80,.62,.26]]),4)}
  b(.06,.26,h+.76,h+.90,-2.68,-2.48,[.30,.42,.50],4);bush(.08,.24,h+.9,-2.66,-2.5,.2,14,r);rod([.15,h+1.95,-2.55],[.15,h+2.75,-2.55],.015,DARK,2);b(-.1,.4,h+1.8,h+1.98,-2.75,-2.35,WARM,3);
  for(const[x,z]of[[-1.12,-2.6],[1.3,-2.6]]){b(x-.2,x+.2,h+.42,h+.47,z-.2,z+.2,WOOD,1);b(x+(x<0?-.2:.15),x+(x<0?-.15:.2),h+.47,h+.92,z-.2,z+.2,WOOD,1);for(const u of[-.17,.14])for(const v of[-.17,.14])b(x+u,x+u+.04,h,h+.42,z+v,z+v+.04,WOOD,1)}
  b(4.1,4.44,h,h+1.9,-3.4,-1.9,WOOD,1);for(let k=0;k<4;k++)for(let z=-3.32;z<-2;){const w=.04+r()*.06;b(4.02,4.12,h+.12+k*.46,h+.36+k*.46+r()*.1,z,z+w,pick([KRAFT,[.42,.17,.14],[.24,.34,.40],PAPER,[.72,.56,.26]]),4);z+=w+.015}
  for(const[x,z,s]of[[-3.55,-.5,1.5],[3.75,-.6,1.2]]){b(x-.22,x+.22,h,h+.42,z-.22,z+.22,[.78,.70,.62],4);tree(x,h+.35,z,s,80+s*10,true)}
  for(let i=0;i<9;i++){const x=-1.4+r()*1.7,z=-5.3+r()*1.1,w=.09+r()*.07;ob(x,h+.035+w/2,z,w,w,w,r()*3,pick([[.85,.25,.18],[.95,.72,.12],[.20,.46,.70],[.30,.58,.34]]),4)}
  b(-3.6,-2.2,h+.72,h+.76,-5.1,-3.85,[.62,.48,.40],4);for(const z of[-6.9,-6.1])b(4.4,4.43,h+1.35,h+1.85,z,z+.55,pick([[.80,.62,.26],[.30,.46,.50]]),4);
  // 其他樓層：沙發、餐桌、盆栽、陽台曬衣
  for(let k=2;k<8;k++)if(k!==5){const g=FL(k),sx=k%2?-3.6:1,c=pick([[.42,.17,.14],[.26,.36,.42],[.56,.46,.34],[.34,.40,.28]]);b(sx,sx+2.2,g+.14,g+.44,-1.9,-1,c,4);b(sx,sx+2.2,g+.44,g+.86,-1.95,-1.72,c,4);b(k%2?.7:-2.6,k%2?2.2:-1.1,g+.7,g+.75,-1.5,-.6,WOOD,1);b(k%2?1.4:-1.9,k%2?1.5:-1.8,g,g+.7,-1.1,-1,DARK,2);
    const px=k%2?3.5:-3.4;b(px-.2,px+.2,g,g+.4,.9,1.3,KRAFT,6);tree(px,g+.35,1.1,1.5,90+k,true);if(k%3!==1){const x0=k%2?-2.9:-.4;rod([x0,g+2.05,1.5],[x0+3,g+2.05,1.5],.03,DARK,2);for(let i=0;i<5;i++){const w=.3+r()*.22,l=.4+r()*.4;b(x0+.15+i*.58,x0+.15+i*.58+w,g+2.03-l,g+2.03,1.48,1.52,pick([[.86,.84,.80],[.30,.44,.60],[.80,.40,.34],[.90,.76,.42],[.45,.55,.46]]),4)}}}
  /* ---- 屋頂花園 ---- */
  const arc=[];for(let i=0;i<=N;i++)arc.push(P(i));plan([[-4.6,-8],[4.8,-8],...arc.slice(3),[16.2,-24],[-4.6,-24]].map(([x,z])=>[x,z]),FL(8)-.05,ROOF,[.40,.35,.35],6);
  const y=ROOF;b(-4.6,-4.3,y,y+1.05,-9.6,-8.2,WHITE,6);
  // 退縮的白色量體：上層兩扇大窗、下層落地門，屋頂小盒子以黑框收邊
  b(-4.6,1.3,y,y+6.5,-24,-9.4,WHITE,6);b(-4.7,1.45,y+6.5,y+6.75,-24.1,-9.3,WHITE,6);
  for(const z of[-14.1,-17.9]){b(1.28,1.34,y+3.75,y+5.65,z,z+2.9,lamp(.55),3);b(1.3,1.38,y+3.75,y+5.65,z+1.42,z+1.48,DARK,2)}
  for(const[z,w]of[[-13.4,1.9],[-16.6,2.4],[-21.4,2.6]]){b(1.28,1.34,y,y+2.5,z,z+w,lamp(.7),3);b(1.3,1.4,y,y+2.5,z+w/2-.04,z+w/2+.04,DARK,2);b(1.3,1.42,y+2.5,y+2.6,z-.05,z+w+.05,DARK,2)}
  b(-3.4,1.5,y+6.75,y+8.7,-23.4,-19.6,WHITE,6);b(-3.6,1.7,y+6.7,y+9,-19.75,-19.45,DARK,6);b(-3.6,1.7,y+6.7,y+9,-23.6,-23.3,DARK,6);b(1.4,1.65,y+8.7,y+9,-23.5,-19.5,DARK,6);
  // 造型圍籬：粗黑橫梁沿弧形立面由高往低斜下，立柱往下越過女兒牆
  const top=k=>y+5.95-(k-3)/(N-3)*3.15,thick=k=>1.75-(k-3)/(N-3)*.55,out=(k,o)=>{const p=P(Math.max(0,k-.05)),q=P(Math.min(N,k+.05)),l=Math.hypot(q[0]-p[0],q[1]-p[1]),c=P(k);return[c[0]-(q[1]-p[1])/l*o,c[1]+(q[0]-p[0])/l*o]};
  for(let k=2.9;k<N-.01;k+=.45){const e=Math.min(N,k+.46),go=q=>.24+.38*Math.max(0,1-(q-2.9)/2.4),a=out(k,go(k)),c=out(e,go(e)),L=Math.hypot(c[0]-a[0],c[1]-a[1]),ux=(c[0]-a[0])/L,uz=(c[1]-a[1])/L;ext([[0,top(k)-thick(k)],[0,top(k)],[L,top(e)],[L,top(e)-thick(e)]],0,.42,([u,v],o)=>[a[0]+ux*u-uz*o,v,a[1]+uz*u+ux*o],DARK,6)}
  const posts=[3.7,4.85,6,7.2,8.4,9.6,10.75];for(const k of posts){const p=out(k-.13,.45),q=out(k+.13,.45),a=Math.atan2(-(q[1]-p[1]),q[0]-p[0]),c=out(k,.47),h=top(k)-.5,lo=y-1.25;ob(c[0],(h+lo)/2,c[1],.66,h-lo,.5,a,DARK,6);const g=out(k,-.35);ob(g[0],y+.12,g[1],.3,.1,.3,a,lamp(1.1),3)}
  {const e=P(N);b(e[0]-.5,e[0]+.35,y-1.4,y+3.4,e[1]-.5,e[1]+.25,DARK,6);b(12.4,e[0],y+1.5,y+2.75,-24.25,-23.85,DARK,6);b(12.4,12.95,y-1,y+2.6,-24.25,-23.85,DARK,6);b(1.3,12.4,y,y+1.05,-24.15,-23.9,WHITE,6)}
  {const g=out(2.95,-.5);ob(g[0],y+2.9,g[1],1.1,6,1.1,-.8,WHITE,6)}
  // 木平台：依弧形邊界裁切
  const front=x=>{for(let k=0;k<=N;k+=.05){const p=out(k,-1.5);if(p[0]>=x)return Math.min(-9.8,p[1])}return -23.4};
  for(let x=1.7;x<14.2;x+=.44){const f=front(x+.38);if(f>-23)b(x,x+.38,y+.02,y+.09,-23.5,f,WOOD,1)}
  // 沿圍籬的植栽槽
  for(let k=3.6;k<9.6;k+=1.16){const c=out(k+.5,-.95),p=out(k,-.95),q=out(Math.min(N,k+1),-.95),a=Math.atan2(-(q[1]-p[1]),q[0]-p[0]);ob(c[0],y+.32,c[1],2.1,.64,.75,a,KRAFT,6);for(let i=0;i<4;i++){const g=out(k+.2+i*.2,-.95);bush(g[0]-.25,g[0]+.25,y+.62,g[1]-.25,g[1]+.25,.55+(i%2)*.25,20,r)}}
  const pot=(x,z,w,l,h,seed)=>{b(x-w/2,x+w/2,y,y+.66,z-l/2,z+l/2,KRAFT,6);bush(x-w/2+.1,x+w/2-.1,y+.64,z-l/2+.1,z+l/2-.1,.5,70,r);tree(x,y+.5,z,h,seed,true)};
  pot(3.3,-11.6,2.6,1.8,4.8,61);pot(9.3,-12.9,1.5,1.5,3.6,67);
  // 座位
  b(6.7,9.3,y+.72,y+.78,-18.2,-17.2,WOOD,1);for(const x of[7,8.9])b(x,x+.12,y+.09,y+.72,-17.8,-17.6,DARK,2);b(7.8,8.1,y+.78,y+1.05,-17.8,-17.5,WARM,3);for(const z of[-19,-16.6]){b(6.8,9.2,y+.42,y+.49,z,z+.42,WOOD,1);for(const x of[7,8.9])b(x,x+.1,y+.09,y+.42,z+.08,z+.34,DARK,2)}
  for(const[x,z,a]of[[10.8,-19.2,.7],[5,-14.6,2.6]]){ob(x,y+.32,z,.8,.32,.8,a,[.42,.17,.14],4);ob(x-Math.sin(a)*.36,y+.62,z-Math.cos(a)*.36,.8,.56,.14,a,[.42,.17,.14],4)}
  // 串燈：從白色量體拉到圍籬
  for(const[z,k]of[[-11.6,5.2],[-15.6,7.4],[-20.4,9.8]]){const e=out(k,.1),A0=[1.4,y+3.4,z],Z0=[e[0],Math.min(y+3.6,top(k)-.3),e[1]],pt=u=>[A0[0]+(Z0[0]-A0[0])*u,A0[1]+(Z0[1]-A0[1])*u-.75*4*u*(1-u),A0[2]+(Z0[2]-A0[2])*u];for(let i=0;i<12;i++){rod(pt(i/12),pt((i+1)/12),.015,DARK,2);if(i){const p=pt(i/12);b(p[0]-.05,p[0]+.05,p[1]-.14,p[1],p[2]-.05,p[2]+.05,WARM,3)}}}
  return{box:new Float32Array(d),mesh:new Float32Array(t),glass:new Float32Array(T)}}
export function eventSet(){ // 場佈示範
  const{d,b,rod}=builder(),R=[.62,.24,.25];b(-16,16,-.3,0,-11,14,[.55,.52,.52],6);b(-7,7,0,.7,-9,-4,[.3,.25,.28],1);b(-2,2,0,.35,-4,-3.4,[.3,.25,.28],1);b(-6,6,.7,5.4,-8.8,-8.6,R,4);b(-4.4,.6,2,4.3,-8.6,-8.5,PAPER,4);b(1.4,4.6,2.6,3,-8.6,-8.5,PAPER,4);b(1.4,3.4,2,2.25,-8.6,-8.5,PAPER,4);
  for(const x of[-7.6,7.4])for(const z of[-9,-3.6]){b(x,x+.24,0,6.6,z,z+.24,DARK,2)}for(const z of[-9,-3.6])b(-7.6,7.64,6.4,6.62,z,z+.22,DARK,2);for(const x of[-7.6,7.4])b(x,x+.24,6.4,6.62,-9,-3.4,DARK,2);
  for(let x=-6;x<=6;x+=2)b(x,x+.3,5.95,6.4,-3.65,-3.35,WARM,3);b(3.6,4.4,.7,1.85,-5.6,-5.1,WOOD,1);
  for(let j=0;j<6;j++)for(let i=0;i<12;i++){const x=-7.3+i*1.12+(i>5?1.3:0),z=-1.6+j*1.45;b(x,x+.48,.42,.47,z,z+.46,PAPER,4);b(x,x+.48,.47,.98,z+.42,z+.46,PAPER,4);for(const q of[0,.44]){b(x+q,x+q+.04,0,.42,z,z+.04,DARK,2);b(x+q,x+q+.04,0,.42,z+.42,z+.46,DARK,2)}}
  for(const x of[-11.5,-11.5+22]){for(let k=0;k<3;k++){const z=-7+k*5;b(x,x+1.3,0,4,z,z+.12,k%2?PAPER:R,4);b(x+.2,x+1.1,1.4,2.9,z+.12,z+.16,k%2?R:PAPER,4)}}
  b(-3,3,.0,.9,9.6,10.5,WOOD,1);return{box:new Float32Array(d),mesh:new Float32Array(0)}}
// 人物與車輛的曲面零件：每種零件只建一次，用實例化大量繪製
function parts(){
  const out={},add=(name,f,nu,nv,out0)=>{const v=[],V=(i,j)=>{const u=i/nu,w=j/nv,e=.0015,A=f(Math.min(1,u+e),w),B=f(Math.max(0,u-e),w),C=f(u,(w+e)),D=f(u,(w-e));let n=cross(sub(A,B),sub(C,D)),l=Math.hypot(...n);const p=f(u,w);if(l<1e-9){n=out0?out0(p,u):p;l=Math.hypot(...n)||1}return[p,n.map(k=>k/l)]};
    let flip=null;for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const q=[V(i,j),V(i+1,j),V(i+1,j+1),V(i,j+1)],ref=out0||(p=>p);for(const x of q){const o=ref(x[0],i/nu);if(dot(x[1],o)<0)x[1]=x[1].map(k=>-k)}for(let[a,g,k]of[[0,1,2],[0,2,3]]){const m=cross(sub(q[g][0],q[a][0]),sub(q[k][0],q[a][0]));if(Math.hypot(...m)<1e-10)continue;if(dot(m,q[a][1].map((c,h)=>c+q[g][1][h]+q[k][1][h]))<0)[g,k]=[k,g];for(const z of[a,g,k])v.push(...q[z][0],...q[z][1])}}
    (out[name]??=[]).push(...v)};
  const TAU=Math.PI*2,sg=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p),lerp=(P,u)=>{const t=u*(P.length-1),i=Math.min(P.length-2,t|0),f=t-i;return P[i].map((v,k)=>v+(P[i+1][k]-v)*f)},smooth=(P,u)=>{const t=u*(P.length-1),i=Math.min(P.length-2,t|0),f=t-i,g=k=>P[Math.max(0,Math.min(P.length-1,k))];return P[i].map((_,k)=>cr(g(i-1)[k],g(i)[k],g(i+1)[k],g(i+2)[k],f))};
  const ax=p=>[p[0],0,p[2]];
  add('ball',(u,w)=>[.5*Math.sin(u*Math.PI)*Math.cos(w*TAU),.5*Math.cos(u*Math.PI),.5*Math.sin(u*Math.PI)*Math.sin(w*TAU)],8,12);
  const limb=[[0,.5],[.30,.485],[.44,.44],[.5,.30],[.49,.10],[.45,-.12],[.40,-.32],[.34,-.44],[.22,-.49],[0,-.5]];add('limb',(u,w)=>{const[R,y]=lerp(limb,u);return[R*Math.cos(w*TAU),y,R*Math.sin(w*TAU)]},9,9);
  // 軀幹：肩寬、收腰、臀部；橫斷面為圓角矩形
  const tor=[[0,0,.5],[.24,.30,.495],[.40,.42,.45],[.49,.48,.36],[.50,.50,.24],[.455,.48,.05],[.405,.44,-.14],[.415,.46,-.30],[.44,.48,-.42],[.36,.40,-.485],[0,0,-.5]];add('torso',(u,w)=>{const[a,b,y]=lerp(tor,u),c=Math.cos(w*TAU),d=Math.sin(w*TAU);return[a*sg(c,.78),y,b*sg(d,.78)]},20,14);
  add('skirt',(u,w)=>{const[R,y]=lerp([[0,.5],[.36,.49],[.40,.3],[.46,0],[.5,-.48],[.44,-.5],[0,-.48]],u);return[R*Math.cos(w*TAU),y,R*Math.sin(w*TAU)]},12,12);
  // 頭：下巴收窄、後腦較圓；頭髮蓋在上後方
  add('head',(u,w)=>{const a=u*Math.PI,y=Math.cos(a),R=Math.sin(a)*(y<0?1-.30*y*y:1),z=R*Math.sin(w*TAU);return[.5*R*Math.cos(w*TAU)*.94,.5*y,.5*z*(z<0?.96:1.06)-(y<-.2?.05*-y:0)]},10,14);
  add('hair',(u,w)=>{const c=Math.cos(w*TAU),d=Math.sin(w*TAU),low=d<-.15?.42-.10*Math.min(1,(-d-.15)*2):.42+.30*Math.min(1,(d+.15)*1.2),a=u*Math.PI*low*1.02;return[.5*Math.sin(a)*c,.5*Math.cos(a),.5*Math.sin(a)*d]},8,16);
  add('bob',(u,w)=>{const c=Math.cos(w*TAU),d=Math.sin(w*TAU),low=d<-.2?.40:.86,a=u*Math.PI*low;return[.5*Math.sin(Math.min(a,1.75))*c,a<1.75?.5*Math.cos(a):.5*Math.cos(1.75)-(a-1.75)*.5,.5*Math.sin(Math.min(a,1.75))*d]},10,16);
  // 車身斷面：z、半寬、底、頂
  const loft=(name,P,n,nu,nv,soft=true)=>add(name,(u,w)=>{const[z,W,b,t]=(soft?smooth:lerp)(P,u),c=Math.cos(w*TAU),d=Math.sin(w*TAU);return[W*sg(c,2/n),(b+t)/2+(t-b)/2*sg(d,2/n),z]},nu,nv,(p,u)=>{const[,W,b,t]=(soft?smooth:lerp)(P,u);return u<.02?[0,0,-1]:u>.98?[0,0,1]:[p[0]/(W||1),(p[1]-(b+t)/2)/((t-b)/2||1),0]});
  loft('sedan',[[-2.20,0,.48,.52],[-2.20,.62,.34,.62],[-2.12,.78,.28,.70],[-1.85,.87,.25,.76],[-1.45,.90,.24,.82],[-.95,.905,.24,.88],[-.4,.91,.24,.93],[.3,.91,.24,.95],[1.0,.905,.24,.96],[1.6,.89,.25,.97],[1.98,.84,.28,.95],[2.14,.74,.34,.86],[2.18,.60,.40,.78],[2.18,0,.56,.62]],4.6,30,22);
  loft('cabin',[[-1.02,.0,.86,.88],[-.98,.70,.84,.90],[-.70,.74,.84,1.09],[-.38,.735,.84,1.28],[-.06,.70,.84,1.395],[.35,.69,.84,1.43],[.80,.69,.84,1.41],[1.14,.695,.84,1.31],[1.44,.70,.84,1.12],[1.66,.68,.84,.97],[1.68,0,.86,.9]],3.4,24,20);
  loft('roof',[[-.14,0,1.38,1.40],[-.13,.53,1.375,1.418],[.08,.61,1.375,1.452],[.40,.625,1.38,1.470],[.75,.615,1.375,1.456],[1.00,.57,1.345,1.412],[1.05,0,1.36,1.38]],3,14,16);
  loft('van',[[-4.8,0,1.2,1.3],[-4.8,1.02,.42,2.6],[-4.68,1.16,.34,2.80],[-4.3,1.215,.32,2.9],[0,1.22,.32,2.93],[4.3,1.215,.32,2.9],[4.7,1.17,.34,2.8],[4.8,1.05,.42,2.6],[4.8,0,1.2,1.3]],7,16,24,false);
  // 輪胎與輪圈：軸向為 x
  add('tire',(u,w)=>{const[R,x]=lerp([[.60,.5],[.90,.5],[1,.34],[1,-.34],[.90,-.5],[.60,-.5]],u);return[x,.5*R*Math.cos(w*TAU),.5*R*Math.sin(w*TAU)]},5,20,(p,u)=>u<.15?[1,0,0]:u>.85?[-1,0,0]:[0,p[1],p[2]]);
  add('rim',(u,w)=>{const k=Math.cos(w*TAU*5),[R,x]=lerp([[0,.40],[.16,.42],[.22,.34],[.52,.30+.10*(k>0?k:0)],[.60,.44],[.62,.30]],u);return[x,.5*R*Math.cos(w*TAU),.5*R*Math.sin(w*TAU)]},8,40,()=>[1,0,0]);
  return out}
// 街道動畫：車輛會跟車、紅燈停；行人進出大樓、逛商鋪、過馬路、在屋頂花園散步
function street(){
  const r=rng(99),pick=a=>a[r()*a.length|0],N2=[.863,.505],D2=[.505,-.863],lane=(k,o)=>[13+D2[0]*k+N2[0]*o,5+D2[1]*k+N2[1]*o];
  const line=pts=>{const P=[];for(let i=0;i<pts.length-1;i++){const g=k=>pts[Math.max(0,Math.min(pts.length-1,k))],n=Math.max(2,Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1])/1.5|0);for(let j=0;j<n;j++)P.push([0,1].map(c=>cr(g(i-1)[c],g(i)[c],g(i+1)[c],g(i+2)[c],j/n)))}P.push(pts.at(-1));const S=[0];for(let i=1;i<P.length;i++)S.push(S[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));
    return{L:S.at(-1),at(s){s=Math.max(0,s);let a=0,b=S.length-1;while(b-a>1){const m=a+b>>1;S[m]<=s?a=m:b=m}const t=(s-S[a])/(S[b]-S[a]||1),dx=P[b][0]-P[a][0],dz=P[b][1]-P[a][1],l=Math.hypot(dx,dz)||1;return[P[a][0]+dx*t,P[a][1]+dz*t,dx/l,dz/l]},near(x,z){let m=1e9,k=0;P.forEach((p,i)=>{const e=Math.hypot(p[0]-x,p[1]-z);if(e<m){m=e;k=i}});return S[k]}}};
  const E=[[-125,14.4],[-60,14.4],[-10,14.4],[2,14.8],[12,18.4],[24,20.6],[60,20.6],[125,20.6]],W=[[125,15.2],[60,15.2],[26,15.2],[14,13],[4,9.4],[-10,8.9],[-60,8.9],[-125,8.9]],C=[lane(118,-3.2),lane(60,-3.2),lane(14,-3.2),lane(4,-3.2),[8.6,7.6],[2,9.1],[-10,8.9],[-60,8.9],[-125,8.9]],D=[[-125,14.4],[-60,14.4],[-10,14.4],[2,14],[10,11.4],lane(3,3.2),lane(14,3.2),lane(60,3.2),lane(118,3.2)];
  const roads=[[E,[-11.5,14.4]],[W,[25,15.2]],[C,lane(13.4,-3.2)],[D,[-11.5,14.4]]].map(([p,s])=>{const l=line(p);l.stop=l.near(...s);return l});
  const paint=[[.86,.85,.83],[.12,.12,.14],[.55,.56,.58],[.50,.12,.10],[.13,.22,.38],[.95,.70,.08],[.95,.70,.08],[.80,.80,.80]],cars=[];
  roads.forEach((l,i)=>{const n=[5,5,4,4][i];for(let k=0;k<n;k++){const t=r(),kind=t<.13?'bus':t<.42?'bike':'car';const taxi=kind==='car'&&r()<.13,col=taxi?Object.assign([.96,.70,.05],{taxi:true}):kind==='bus'?[.16,.40,.33]:pick([[.82,.82,.81],[.05,.05,.06],[.42,.44,.47],[.44,.05,.05],[.07,.15,.32],[.66,.64,.60]]);cars.push({l,s:(k+r()*.5)/n*l.L,v:7,kind,c:col,len:kind==='bus'?9.6:kind==='bike'?1.8:4.3,max:8+r()*2.5,o:kind==='bike'?1.5:0})}});
  // 行人路線：第三個值是高度，'x' 表示在此等綠燈過馬路
  const R=37.59,side=[[-7,3],[-2.6,4.3],[4.6,4.2],[8.4,.6],[12.2,-5.4],[17,-13.4],[21.4,-21.4]],inn=[[.1,2.4],[.1,-1.2],[-.2,-5],[.4,-10.8],[.8,-13]],routes=[
    [[-7.4,-24],[-7.2,-8],[-6.6,2.4],[-2,3.6],...inn,[.1,-15.4],[-.2,-18.6],[1.4,-18.8],[1.6,-13],[.8,-10.8],[1,-5],[.4,-1.2],[.6,2.4],[4.6,4.2],[8.4,.6],[14.6,-9.4],[21.4,-21.4]],
    [[21.4,-21.4],[12.2,-5.4],[5,3.8],[.9,2.8],[.5,-1],[-.9,-4],[-1.5,-6.6],[-1.4,-7,0,3],[-.6,-4.6],[-.2,-1],[-.3,2.6],[-4,3.4],[-7.2,-6],[-7.4,-24]],
    [[-6.6,32],[-6.6,20.4,'x'],[-6.6,3.2],[-2,3.4],...inn,[.9,-16],[1.9,-14.6,0,2],[.9,-12],[.9,-5],[.3,-1],[-.2,2.8],[-6.6,3.2,'x'],[-6.6,20.4],[-6.6,32]],
    [[26,14],[18.4,11.4,'x'],[6.6,4],[3,4],[.8,2.6],[.4,-1],[-.6,-6],[.6,-11],[.5,-19],[-.2,-17],[.2,-11],[-.4,-4],[-.1,-1],[.2,2.6],[4,4.4],[6.6,4,'x'],[18.4,11.4],[26,14]],
    [...side,...side.slice().reverse()],[...side.slice().reverse(),...side],[[-16.5,6],[-16.5,-30],[-16.5,6],[-40,6],[-16.5,6]],[[20,14.2],[60,14],[20,14.2]],[[-10,21],[-40,21],[-10,21]],
    [[4.8,-13.2,R],[9.6,-15.4,R],[12,-19,R,3],[10.4,-15,R],[4.8,-13.2,R]],[[10,-20.8,R],[10.8,-17,R],[8.4,-15.2,R,4],[10.8,-17,R],[11.6,-20.6,R],[10,-20.8,R]]];
  const F5=FL(5)+.03,home=[[[2.9,-6.3,F5,5],[1.9,-3.6,F5],[2.1,-.7,F5,6],[-1.4,-.5,F5,5],[-1.6,-1.4,F5],[1.9,-1.5,F5],[2,-4,F5],[2.9,-6.3,F5]]];
  for(const k of[2,3,4,6,7]){const y=FL(k)+.02;home.push([[-3,.5,y,3+k%3],[2.6,.6,y,4],[2.4,-2.6,y,3],[-.6,-2.8,y],[-3,.5,y]])}
  routes.push(...home);
  const cloth=[[.16,.17,.22],[.70,.66,.60],[.45,.14,.12],[.20,.30,.42],[.78,.76,.74],[.30,.34,.24],[.62,.42,.22],[.12,.11,.13]],skin=[[.80,.60,.48],[.70,.50,.38],[.86,.68,.56]],folk=[];
  const look=()=>{const f=r()>.5,o={top:pick(cloth),leg:pick([[.13,.16,.24],[.09,.09,.10],[.30,.30,.32],[.46,.40,.32],[.16,.22,.34]]),skin:pick([[.80,.58,.45],[.70,.49,.37],[.87,.67,.54],[.62,.42,.31]]),hair:pick([[.035,.03,.03],[.07,.05,.04],[.13,.08,.055],[.34,.32,.31]]),long:f&&r()>.35,skirt:f&&r()>.55,sleeve:r()>.5,shoe:pick([[.06,.05,.05],[.75,.73,.70],[.28,.17,.11]]),bagc:pick([[.36,.20,.12],[.09,.09,.10],[.52,.46,.38],[.40,.12,.12]])};return o};
  routes.forEach((p,i)=>{const n=([6,5,3,3,4,4,2,2,2,1,1][i]??1);for(let k=0;k<n;k++)folk.push({p,i:Math.min(p.length-2,(k+r()*.8)/n*(p.length-1)|0),f:r(),v:1.1+r()*.45,ph:r()*6,h:.93+r()*.13,off:(r()-.5)*.9,wait:0,bag:r()>.6,...look()})});
  for(const c of cars)if(c.kind==='bike')c.rider={h:1,ph:0,...look(),skirt:false,helmet:pick([[.85,.85,.84],[.72,.12,.10],[.10,.11,.13],[.92,.70,.12],[.20,.36,.55]])};
  const sitters=Array.from({length:14},()=>({h:1,ph:r()*6,...look()}));
  // 靜態姿勢：x, z, 朝向, 高度, 身高比例, 是否站立
  const seated=[[8,-18.8,Math.PI,37.59,1],[7.4,-16.4,0,37.59,1],[-2.75,-6.6,-Math.PI/2,.02,1,1],
    [-1.08,-2.6,-Math.PI/2,F5,1],[1.26,-2.6,Math.PI/2,F5,.96],[2.42,-1.3,.5+Math.PI,F5,1],[-.6,-4.55,2.4,F5-.3,.62],...[2,3,4,6,7].map(k=>[k%2?-2.6:2,-1.35,Math.PI,FL(k),1])];
  let T=0;
  function step(dt){T+=dt;const ph=T%36,go=ph<17,walk=ph>20&&ph<28;
    for(const c of cars){const[x,z,hx,hz]=c.pos=c.l.at(c.s);let gap=99;const d=c.l.stop-c.s-c.len/2,busy=c.l===roads[2]&&cars.some(o=>o.l===roads[1]&&o.pos&&o.pos[0]>-4&&o.pos[0]<44&&(o.v>.5||o.pos[0]<20));if((!go||busy)&&d>-1&&d<40)gap=Math.min(gap,Math.max(0,d));
      for(const o of cars)if(o!==c&&o.pos){const dx=o.pos[0]-x,dz=o.pos[1]-z,f=dx*hx+dz*hz,l=Math.abs(-dx*hz+dz*hx+(o.o-c.o));if(f>0&&f<34&&l<1.7&&hx*o.pos[2]+hz*o.pos[3]>.25)gap=Math.min(gap,Math.max(0,f-(c.len+o.len)/2-1.6))}
      const want=Math.min(c.max,Math.sqrt(2*3.2*Math.max(0,gap-.3)));c.brake=want<c.v-.05;c.v+=Math.max(-7*dt,Math.min(2.4*dt,want-c.v));if(c.v<.02)c.v=0;c.s+=c.v*dt;if(c.s>=c.l.L){c.s=0;const first=Math.min(...cars.filter(o=>o!==c&&(o.l===c.l||roads.indexOf(o.l)%3===0&&roads.indexOf(c.l)%3===0)).map(o=>o.s));if(first<14){c.s=-(14-first)-6}}}
    for(const m of folk){const a=m.p[m.i],e=m.p[m.i+1];m.go=true;if(m.f===0||m.f<.001){if(a[2]==='x'&&!walk){m.go=false;continue}if(a[3]&&m.wait<a[3]){m.wait+=dt;m.go=false;continue}}m.wait=0;
      const L=Math.hypot(e[0]-a[0],e[1]-a[1])||1;m.f+=m.v*(a[2]==='x'?1.5:1)*dt/L;m.ph+=m.v*dt*4.6;if(m.f>=1){m.f=0;m.i++;if(m.i>=m.p.length-1)m.i=0}}
  }
  const Kn=['box','ball','limb','torso','skirt','head','hair','bob','sedan','cabin','roof','van','tire','rim'];
  function draw(cam){const B=Object.fromEntries(Kn.map(k=>[k,[]])),Z=[],cx=cam?cam[0]:0,cy=cam?cam[1]:0,cz=cam?cam[2]:0;
    // 以世界座標軸放置零件：X 右、Y 上、Zv 後
    const put=(k,p,X,Y,Q,w,h,d,c,m=4)=>B[k].push(X[0]*w,X[1]*w,X[2]*w,0,Y[0]*h,Y[1]*h,Y[2]*h,0,Q[0]*d,Q[1]*d,Q[2]*d,0,p[0],p[1],p[2],1,c[0],c[1],c[2],m,w,h,d);
    const blob=(x,y,z,w,d,a)=>{const C=Math.cos(a),S=Math.sin(a);Z.push(w*C,0,-w*S,0,0,.02,0,0,d*S,0,d*C,0,x,y,z,1,0,0,0,11,w,.02,d)};
    const frame=(x,y,z,a)=>{const C=Math.cos(a),S=Math.sin(a),X=[C,0,-S],Y=[0,1,0],Q=[S,0,C],at=(u,v,d)=>[x+u*C+d*S,y+v,z-u*S+d*C];return{X,Y,Q,at,p:(k,u,v,d,w,h,l,c,m)=>put(k,at(u,v,d),X,Y,Q,w,h,l,c,m),
      // 兩點之間的肢段
      seg:(k,A,E,w,d,c,m)=>{const P=at(...A),N=at(...E),V=sub(P,N),L=Math.hypot(...V)||1e-3,y1=V.map(q=>q/L);let q1=cross(X,y1);const l=Math.hypot(...q1)||1;q1=q1.map(v=>v/l);const x1=cross(y1,q1);put(k,P.map((v,i)=>(v+N[i])/2),x1,y1,q1,w,L+w*.55,d,c,m)}}};
    const far=(x,y,z)=>Math.hypot(x-cx,y-cy,z-cz);
    const SHOE=[.07,.06,.06],EYE=[.05,.04,.04];
    function man(x,y,z,a,ph,go,m,pose){const k=m.h,D=far(x,y,z),near=D<26,mid=D<60,F=frame(x,y,z,a),v=(p)=>p.map(q=>q*k);
      const sit=pose==='sit',ride=pose==='ride',w=go?Math.sin(ph):0,bob=go?Math.abs(Math.cos(ph))*.025:Math.sin(T*1.6+m.ph)*.004,hip=(sit||ride?.50:.90)+bob,L1=.43,L2=.42,lean=ride?-.10:go?-.03:0;
      if(!ride)blob(x,y+.02,z,.62*k,.62*k,a);
      for(const s of[-1,1]){const g=s*w,A=[s*.085,hip,0];let kn,an;if(sit){kn=[s*.10,hip+.02,-.42];an=[s*.10,.09,-.45]}else if(ride){kn=[s*.15,hip-.06,-.40];an=[s*.13,.0,-.36]}
          else{const th=go?g*.50+.04:s*.03,sw=go?Math.max(0,Math.cos(ph+(s<0?Math.PI:0)))*.85+.08:.04;kn=[s*.088,hip-L1*Math.cos(th),-L1*Math.sin(th)];an=[s*.085,kn[1]-L2*Math.cos(th-sw),kn[2]-L2*Math.sin(th-sw)]}
        const skirt=m.skirt&&!ride,lc=skirt?m.skin:m.leg;F.seg('limb',v(A),v(kn),.165*k,.175*k,lc);F.seg('limb',v(kn),v(an),.125*k,.13*k,lc);F.p('ball',an[0]*k,(an[1]-.045)*k,(an[2]-.055)*k,.095*k,.085*k,.25*k,m.shoe||SHOE);
        const sh=[s*.205,hip+.50,lean],r2=ride?-.95:sit?-.5:go?-g*.55:s*.02,bend=ride?.35:sit?1.0:go?.45+.25*Math.max(0,-g):.14,el=[s*(ride?.27:.245),sh[1]-.27*Math.cos(r2),lean+.27*Math.sin(r2)],fr=r2-bend,ha=[s*(ride?.25:.235),el[1]-.25*Math.cos(fr),el[2]+.25*Math.sin(fr)];
        F.seg('limb',v(sh),v(el),.108*k,.112*k,m.top);F.seg('limb',v(el),v(ha),.082*k,.085*k,m.sleeve?m.skin:m.top);if(mid)F.p('ball',ha[0]*k,(ha[1]-.05)*k,ha[2]*k,.07*k,.12*k,.085*k,m.skin)}
      F.p('torso',0,(hip+.27)*k,lean*.6*k,.43*k,.66*k,.25*k,m.top);if(m.skirt&&!ride)F.p('skirt',0,(hip-(sit?.02:.16))*k,(sit?-.16:0)*k,.42*k,(sit?.24:.46)*k,(sit?.62:.36)*k,m.leg);else F.p('ball',0,(hip+.0)*k,0,.335*k,.21*k,.205*k,m.leg);
      const hy=hip+.745,hz=lean*1.3-.015;F.seg('limb',v([0,hip+.68,lean]),v([0,hip+.56,lean*.8]),.105*k,.11*k,m.skin);F.p('head',0,hy*k,hz*k,.185*k,.245*k,.215*k,m.skin);
      if(ride){F.p('ball',0,(hy+.035)*k,(hz+.02)*k,.27*k,.29*k,.30*k,m.helmet,10);F.p('ball',0,(hy+.005)*k,(hz-.065)*k,.22*k,.13*k,.20*k,[.03,.03,.04],7)}
      else{F.p(m.long?'bob':'hair',0,(hy+.018)*k,(hz+.012)*k,.208*k,.262*k,.245*k,m.hair);if(near)for(const s of[-1,1]){F.p('ball',s*.036*k,(hy+.012)*k,(hz-.099)*k,.020*k,.015*k,.012*k,EYE);F.p('ball',s*.092*k,(hy-.005)*k,(hz+.005)*k,.022*k,.055*k,.036*k,m.skin)}if(near){F.p('ball',0,(hy-.018)*k,(hz-.108)*k,.024*k,.038*k,.030*k,m.skin);F.p('ball',0,(hy-.062)*k,(hz-.097)*k,.042*k,.010*k,.012*k,[.52,.24,.20])}}
      if(m.bag&&!sit&&!ride){F.p('torso',.275*k,(hip+.0)*k,.03*k,.11*k,.27*k,.32*k,m.bagc);if(mid)F.seg('limb',v([.24,hip+.14,.03]),v([.12,hip+.56,.0]),.022*k,.03*k,m.bagc)}
    }
    const wheel=(F,u,v,r,w,spin)=>{const c=Math.cos(spin),s0=Math.sin(spin),Yv=F.Y.map((q,i)=>q*c+F.Q[i]*s0),Qv=F.Y.map((q,i)=>-q*s0+F.Q[i]*c),p=F.at(u,r,v),X=u<0?F.X.map(q=>-q):F.X,Q=u<0?Qv.map(q=>-q):Qv;put('tire',p,X,Yv,Q,w,r*2,r*2,[.035,.035,.04]);put('rim',p,X,Yv,Q,w,r*2,r*2,[.62,.63,.66],10)};
    const LT=[1.5,1.35,1.1];
    function auto(x,z,a,c,spin,red,kind){const G=-.235,F=frame(x,G,z,a),near=far(x,0,z)<45;
      if(kind==='bus'){blob(x,G+.03,z,3,10.4,a);F.p('van',0,0,0,1,1,1,c,10);for(const s of[-1,1]){F.p('box',s*1.212,1.95,.2,.04,.98,8.5,[.9,.7,.45],9);for(let i=-3;i<=4;i++)F.p('box',s*1.225,1.95,i*1.06-.35,.03,1.0,.07,[.05,.05,.06]);F.p('box',s*1.215,.72,0,.03,.10,9,[.82,.82,.80])}
        F.p('box',0,1.86,-4.80,2.05,1.45,.05,[.04,.05,.06],7);F.p('box',0,2.72,-4.76,1.5,.26,.06,[1.4,.75,.2],3);F.p('box',0,1.95,4.79,1.9,.9,.05,[.04,.05,.06],7);F.p('box',0,.42,0,2.36,.22,9.3,[.06,.06,.07]);for(const s of[-1,1]){for(const v of[-3.05,2.95])wheel(F,s*1.05,v,.48,.30,spin);F.p('ball',s*.86,.72,-4.78,.32,.22,.12,LT,3);F.p('ball',s*.92,.95,4.78,.2,.36,.1,red,3);F.p('ball',s*1.38,2.15,-4.75,.14,.42,.16,[.06,.06,.07])}return}
      blob(x,G+.03,z,2.3,4.9,a);F.p('sedan',0,0,0,1,1,1,c,10);F.p('cabin',0,0,0,1,1,1,[.04,.05,.06],7);F.p('roof',0,0,0,1,1,1,c,10);
      for(const s of[-1,1]){for(const v of[-1.36,1.36]){F.p('tire',s*.80,.335,v,.24,.80,.80,[.02,.02,.025]);wheel(F,s*.815,v,.325,.22,spin)}
        F.seg('limb',[s*.735,.93,-.88],[s*.585,1.385,-.14],.06,.08,c,10);F.seg('limb',[s*.755,.95,.42],[s*.655,1.36,.40],.05,.10,[.04,.04,.05]);F.seg('limb',[s*.715,.96,1.54],[s*.585,1.365,.96],.07,.16,c,10);
        F.p('ball',s*.66,.655,-2.08,.36,.13,.22,LT,3);F.p('ball',s*.66,.80,2.10,.40,.13,.14,red,3);F.p('ball',s*.98,.99,-.62,.18,.13,.12,c,10);
        if(near){for(const v of[-.55,.42,1.25])F.p('box',s*.908,.62,v,.012,.52,.012,[.03,.03,.035]);for(const v of[.18,1.02])F.p('ball',s*.915,.80,v,.03,.03,.17,[.6,.6,.62],10);F.p('box',s*.90,.29,0,.05,.09,2.1,[.05,.05,.055])}}
      F.p('box',0,.50,-2.185,1.0,.17,.05,[.03,.03,.035]);F.p('box',0,.33,-2.10,1.40,.09,.22,[.05,.05,.055]);F.p('box',0,.56,-2.215,.38,.14,.02,[.88,.88,.86]);F.p('box',0,.62,2.19,.38,.14,.02,[.88,.88,.86]);F.p('box',0,.37,2.12,1.40,.12,.10,[.05,.05,.055]);
      if(c.taxi){F.p('box',0,1.53,.30,.46,.13,.16,[.95,.93,.85]);F.p('box',0,1.53,.215,.36,.08,.01,[.12,.10,.08])}}
    function scooter(x,z,a,c,spin,red,m){const F=frame(x,-.235,z,a);blob(x,-.205,z,.9,2.1,a);wheel(F,0.001,-.64,.235,.11,spin);wheel(F,.001,.62,.235,.12,spin);wheel(F,-.001,-.64,.235,.11,spin);wheel(F,-.001,.62,.235,.12,spin);
      F.p('ball',0,.62,.48,.36,.42,.98,c,10);F.p('ball',0,.34,-.02,.40,.16,.86,[.09,.09,.10]);F.seg('limb',[0,1.02,-.40],[0,.34,-.52],.36,.13,c,10);F.p('ball',0,.50,-.64,.15,.16,.50,c,10);F.p('ball',0,.82,.40,.30,.13,.80,[.05,.05,.055]);F.seg('limb',[-.34,1.06,-.36],[.34,1.06,-.36],.04,.04,[.06,.06,.07]);F.p('ball',0,1.03,-.45,.24,.19,.17,c,10);F.p('ball',0,1.02,-.53,.16,.12,.08,LT,3);F.p('ball',0,.70,.95,.20,.09,.09,red,3);
      for(const s of[-1,1]){F.seg('limb',[s*.26,1.25,-.38],[s*.24,1.07,-.37],.018,.018,[.1,.1,.11]);F.p('ball',s*.28,1.29,-.38,.13,.09,.04,[.06,.06,.07])}F.p('box',0,.56,1.0,.20,.13,.02,[.86,.86,.84]);
      const y=.36,P=F.at(0,y,.26);man(P[0],P[1],P[2],a,0,false,m,'ride')}
    for(const c of cars){let[x,z,hx,hz]=c.l.at(c.s);x+=-hz*c.o;z+=hx*c.o;const a=Math.atan2(-hx,-hz),red=c.brake||c.v<.3?[1.7,.12,.07]:[.75,.06,.04],spin=-c.s/(c.kind==='bus'?.48:.32);if(c.kind==='bike')scooter(x,z,a,c.c,spin,red,c.rider);else auto(x,z,a,c.c,spin,red,c.kind)}
    auto(-11.4,-9,0,[.62,.60,.58],0,[.5,.05,.04],'car');auto(-10.6,-19,0,[.10,.14,.22],0,[.5,.05,.04],'car');
    for(const m of folk){const a=m.p[m.i],e=m.p[m.i+1],dx=e[0]-a[0],dz=e[1]-a[1],l=Math.hypot(dx,dz)||1,x=a[0]+dx*m.f,z=a[1]+dz*m.f,y=typeof a[2]==='number'&&a[2]>1?a[2]:z<-.4&&x<9&&x>-4.2?.02:a[2]==='x'?-.235:0,n=Math.min(1,Math.min(m.f,1-m.f)*l);const h=Math.atan2(-dx,-dz);if(m.a==null)m.a=h;let t=((h-m.a+Math.PI*3)%(Math.PI*2))-Math.PI;if(t<-Math.PI)t+=Math.PI*2;m.a+=t*.14;man(x-dz/l*m.off*n*.6,y,z+dx/l*m.off*n*.6,m.a,m.ph,m.go,m)}
    seated.forEach(([x,z,a,y,k,st],i)=>man(x,y,z,a+Math.sin(T*.5+i*2)*.10,0,false,sitters[i%sitters.length].h===k?sitters[i%sitters.length]:Object.assign(sitters[i%sitters.length],{h:k}),st?'':'sit'));
    // 貓
    {const u=T*.22,x=-.5+Math.cos(u)*1.5,z=-5.2+Math.sin(u)*.7,a=Math.atan2(Math.sin(u)*1.5,-Math.cos(u)*.7),F=frame(x,F5,z,a),c=[.74,.50,.28],w=[.90,.84,.76],g=T*7;blob(x,F5+.02,z,.3,.5,a);F.p('ball',0,.205,0,.15,.16,.42,c);F.p('ball',0,.19,-.13,.13,.15,.17,w);F.p('ball',0,.30,-.23,.13,.12,.125,c);F.p('ball',0,.285,-.285,.06,.05,.05,w);for(const s of[-1,1]){F.seg('limb',[s*.045,.385,-.225],[s*.040,.335,-.225],.030,.022,c);F.p('ball',s*.03,.315,-.285,.016,.018,.01,[.15,.32,.12]);for(const v of[-.13,.13]){const q=Math.sin(g+(s*v>0?0:Math.PI))*.05;F.seg('limb',[s*.045,.17,v],[s*.045,.02,v+q],.045,.05,v<0?w:c)}}F.seg('limb',[0,.26,.19],[Math.sin(T*1.4)*.05,.40,.30],.038,.038,c);F.seg('limb',[Math.sin(T*1.4)*.05,.40,.30],[Math.sin(T*1.4)*.10,.52,.27],.034,.034,c)}
    {const F=frame(2.62,F5,-1.72,.5);F.p('box',0,.80,0,.3,.03,.22,[.86,.82,.74])}
    return{B,Z}}
  for(let i=0;i<200;i++)step(.1);return{step,draw}}
const H5=FL(5),LIGHTS=[ // 位置、顏色、照射範圍（房間）、是否室內
  [[-1.2,4.2,-7.4],[5.4,3.5,2.0],[-4.4,-.1,-12.35],[4.72,5.95,-.35],1],[[-1,3.6,-2.8],[3.4,2.2,1.3],[-4.4,-.1,-12.35],[4.72,5.95,-.35],1],[[0,3,1.6],[3.2,1.9,1.1],[-7,-.6,-.35],[7,3.75,7],0],
  [[-2.2,2.9,-14.6],[4.4,2.7,1.5],[-4.4,-.1,-20.55],[9.3,4.7,-12.35],1],[[5.2,2.9,-14.8],[4.2,2.6,1.5],[-4.4,-.1,-20.55],[9.3,4.7,-12.35],1],[[1,3.4,-18.6],[4.4,2.8,1.7],[-4.4,-.1,-20.55],[9.3,4.7,-12.35],1],
  [[.8,H5+1.5,-22],[4,2.5,1.4],[-1.4,-.1,-23.7],[3,33.1,-20.55],1],[[.8,3,-22],[4,2.5,1.4],[-1.4,-.1,-23.7],[3,33.1,-20.55],1],
  [[.8,11,-22],[4.6,2.9,1.6],[-1.4,-.1,-23.7],[3,33.1,-20.55],1],[[.8,19.5,-22],[4.6,2.9,1.6],[-1.4,-.1,-23.7],[3,33.1,-20.55],1],
  [[.4,H5+2.2,-14],[3,1.9,1.1],[-1.4,H5-.1,-20.55],[2.3,H5+2.9,-8],1],[[-3.3,H5+1.5,-5.2],[3.6,2.0,1.0],[-4.3,H5-.1,-8],[4.6,H5+2.9,2.1],1],[[2.8,H5+1.9,-4],[2.6,1.5,.8],[-4.3,H5-.1,-8],[4.6,H5+2.9,2.1],1],
  [[5,ROOF+2.6,-17.5],[3.6,2.1,1.0],[-4.7,ROOF-.1,-24],[17,ROOF+5,-8],0],[[10.5,ROOF+2.2,-17],[3.2,1.8,.9],[-4.7,ROOF-.1,-24],[17,ROOF+5,-8],0]];

// 路線：x,y,z,水平角,俯仰角,視角。頁面停在 STOPS 指定的點
const PI=Math.PI,ROUTE=[[45,38,48,-.89,-.175,.84],[10,9,30,-.36,-.02,.86],[.4,1.9,12,-.03,.10,.95],[.1,1.7,1.4,-.03,.05,1.0],
  [1.5,1.62,-1.5,-.16,.09,1.12],[.8,1.65,-10.6,0,.0,1.0],[1.95,1.62,-12.7,-.30,.02,1.1],[.8,1.65,-19,.0,.05,1.0],[.8,2.6,-22,.5,.55,1.1],[.8,15,-22,1.7,.35,1.1],[.7,H5+1.6,-21.6,3.0,.0,1.0],[.5,H5+1.6,-10,PI,0,1.0],
  [2.2,H5+1.6,-7.5,3.36,-.02,1.12],[.4,H5+1.65,-.4,3.2,-.05,1.0],[6,37,10,2.8,-.1,.95],[15,47.5,0,2.4,-.2,.95],[11,45,-14,2.0,-.22,.98],[3.1,ROOF+1.75,-22.2,2.42,.10,1.1]];
export const STOPS=[0,4,6,12,17],END=ROUTE.length-1;
function cr(a,b,c,d,t){return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)}
export function camAt(s){s=Math.max(0,Math.min(ROUTE.length-1,s));const i=Math.min(ROUTE.length-2,Math.floor(s)),t=s-i,g=k=>ROUTE[Math.max(0,Math.min(ROUTE.length-1,k))];return g(i).map((_,k)=>cr(g(i-1)[k],g(i)[k],g(i+1)[k],g(i+2)[k],t))}

// 首頁取景：依畫面比例調整鏡頭距離與角度，讓整棟大樓完整入鏡
const HULL=[[-4.7,50.6,-.4],[5.4,52.3,-.4],[-4.7,39,3.2],[5.6,39,3.2],[-4.7,0,2],[5,0,2],[16.8,0,-23.5],[16.8,42,-23.5],[10,0,-7.5],[11.5,0,-10],[10.5,43.5,-8]];let homeKey=0,home=null;
function homeView(asp){const key=Math.round(asp*200);if(key===homeKey)return home;homeKey=key;let[x,y,z,a,p,f]=ROUTE[0];const C=[4,23,-7],T=Math.tan(f/2);
  // 目標範圍（-1 到 1）：左側留給姓名，下方留給選單與分類
  const box=asp<.8?[-.36,.93,-.52,.52]:asp<1.35?[-.22,.94,-.62,.80]:[-.02,.92,-.70,.90];
  for(let n=0;n<40;n++){const fw=[Math.sin(a)*Math.cos(p),Math.sin(p),-Math.cos(a)*Math.cos(p)],V=mul(persp(f,asp,.1,900),look([x,y,z],fw)),X=[],Y=[];for(const h of HULL){const w=V[3]*h[0]+V[7]*h[1]+V[11]*h[2]+V[15];X.push((V[0]*h[0]+V[4]*h[1]+V[8]*h[2]+V[12])/w);Y.push((V[1]*h[0]+V[5]*h[1]+V[9]*h[2]+V[13])/w)}
    const x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),g=Math.max((x1-x0)/(box[1]-box[0]),(y1-y0)/(box[3]-box[2])),m=1+(g-1)*.6;
    a+=((x0+x1)/2-(box[0]+box[1])/2)*T*asp*.6;p+=((y0+y1)/2-(box[2]+box[3])/2)*T*.6;x=C[0]+(x-C[0])*m;y=C[1]+(y-C[1])*Math.min(m,1.02);z=C[2]+(z-C[2])*m}
  return home=[x,y,z,a,p,f]}
export function createScene(canvas,{mode=0,data=tower(),maxDpr=1.5,day=true,live=!mode}={}){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power',preserveDrawingBuffer:mode>0});if(!gl)return null;
  const prog=(v,f)=>{const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,s.replaceAll('NL',String(LIGHTS.length)));gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));const c={};return{p,u:n=>c[n]??=gl.getUniformLocation(p,n)}};
  let P,Q,S;try{P=prog(V,F);Q=prog(VQ,FQ);S=prog(V,FS)}catch(e){console.warn('場景無法啟動',e);return null}
  const cube=[];for(const[ax,sg]of[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]]){const n=[0,0,0];n[ax]=sg;const u=(ax+1)%3,v=(ax+2)%3;const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{const p=[0,0,0];p[ax]=sg/2;p[u]=a/2*sg;p[v]=b/2;return p});for(const i of[0,1,2,0,2,3])cube.push(...q[i],...n)}
  const vao=gl.createVertexArray(),empty=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(cube),gl.STATIC_DRAW);
  for(const[i,o]of[[0,0],[1,12]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,o)}
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data.box,gl.STATIC_DRAW);
  for(let i=0;i<6;i++){gl.enableVertexAttribArray(i+2);gl.vertexAttribPointer(i+2,i<5?4:3,gl.FLOAT,false,92,i*16);gl.vertexAttribDivisor(i+2,1)}
  const mvao=gl.createVertexArray(),mcount=data.mesh.length/10;gl.bindVertexArray(mvao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data.mesh,gl.STATIC_DRAW);
  for(const[i,n,o]of[[0,3,0],[1,3,12],[6,4,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,o)}
  const all=p=>{gl.bindVertexArray(vao);gl.uniform1i(p.u('uMesh'),0);gl.drawArraysInstanced(gl.TRIANGLES,0,36,count);if(mcount){gl.bindVertexArray(mvao);for(let i=0;i<4;i++)gl.vertexAttrib4f(i+2,...[0,1,2,3].map(k=>k===i?1:0));gl.vertexAttrib3f(7,1,1,1);gl.uniform1i(p.u('uMesh'),1);gl.drawArrays(gl.TRIANGLES,0,mcount)}};
  const count=data.box.length/23,tex=(w,h,int,fmt,type,fil)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,int,w,h,0,fmt,type,null);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,fil);for(const k of[gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return t};
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);
  // 玻璃（半透明）、會動的人車
  const gvao=gl.createVertexArray(),gcount=(data.glass?.length||0)/10;gl.bindVertexArray(gvao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,data.glass||new Float32Array(0),gl.STATIC_DRAW);for(const[i,n,o]of[[0,3,0],[1,3,12],[6,4,24]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,o)}
  const geo=(verts,name)=>{const v=gl.createVertexArray(),gb=gl.createBuffer(),buf=gl.createBuffer();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,gb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);for(const[i,o]of[[0,0],[1,12]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,o)}gl.bindBuffer(gl.ARRAY_BUFFER,buf);for(let i=0;i<6;i++){gl.enableVertexAttribArray(i+2);gl.vertexAttribPointer(i+2,i<5?4:3,gl.FLOAT,false,92,i*16);gl.vertexAttribDivisor(i+2,1)}return{v,buf,n:0,k:verts.length/6}};
  const life=live?street():null,lib={},shade=life?geo(cube):null;if(life){lib.box=geo(cube);for(const[k,v]of Object.entries(parts()))lib[k]=geo(v)}
  let crowd=true;const load=(g,a)=>{gl.bindBuffer(gl.ARRAY_BUFFER,g.buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.DYNAMIC_DRAW);g.n=a.length/23},feed=cam=>{if(!life)return;const{B,Z}=crowd?life.draw(cam):{B:{},Z:[]};for(const k in lib)load(lib[k],B[k]||[]);load(shade,Z)};
  const movers=()=>{for(const k in lib)if(lib[k].n){gl.bindVertexArray(lib[k].v);gl.drawArraysInstanced(gl.TRIANGLES,0,lib[k].k,lib[k].n)}};feed();
  // 陰影只在切換日夜時重算
  let sun,L;
  const SZ=Math.min(4096,gl.getParameter(gl.MAX_TEXTURE_SIZE))>=4096&&!matchMedia('(max-width:700px)').matches?4096:2048,dm=tex(2048,2048,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);const df=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,df);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,dm,0);const sm=tex(SZ,SZ,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  const sf=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,sf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,sm,0);
  function setDay(v){day=v;sun=norm(v||mode?[.66,.58,.48]:[.78,.36,.5]);L=mul(ortho(46,38,1,190),look(sun.map((k,i)=>k*90+[4,14,-6][i]),sun.map(k=>-k)));gl.bindFramebuffer(gl.FRAMEBUFFER,sf);gl.viewport(0,0,SZ,SZ);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(S.p);gl.uniformMatrix4fv(S.u('uVP'),false,L);gl.uniform1f(S.u('uFlip'),0);gl.disable(gl.CULL_FACE);all(S);gl.enable(gl.CULL_FACE);lastRef=0}
  function moverShadow(){if(!life)return;gl.bindFramebuffer(gl.FRAMEBUFFER,df);gl.viewport(0,0,2048,2048);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(S.p);gl.uniformMatrix4fv(S.u('uVP'),false,L);gl.uniform1f(S.u('uFlip'),0);gl.uniform1i(S.u('uMesh'),0);gl.disable(gl.CULL_FACE);movers();gl.enable(gl.CULL_FACE)}
  // 後製：環境光遮蔽（牆角、窗框、車底的自然暗部）與燈光暈染
  const post=mode?null:(()=>{try{return{A:prog(VQ,FAO),C:prog(VQ,FC),ms:gl.createFramebuffer(),rs:gl.createFramebuffer(),ao:gl.createFramebuffer(),n:Math.min(4,gl.getParameter(gl.MAX_SAMPLES))}}catch(e){console.warn(e);return null}})();
  function postSize(){const p=post;for(const t of[p.ct,p.dt,p.at])t&&gl.deleteTexture(t);for(const b of[p.cb,p.db])b&&gl.deleteRenderbuffer(b);p.w=W;p.h=H;
    p.cb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,p.cb);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,p.n,gl.RGBA8,W,H);p.db=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,p.db);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,p.n,gl.DEPTH_COMPONENT24,W,H);gl.bindFramebuffer(gl.FRAMEBUFFER,p.ms);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,p.cb);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,p.db);
    p.ct=tex(W,H,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);p.dt=tex(W,H,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,p.rs);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,p.ct,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,p.dt,0);
    p.aw=Math.max(1,W>>1);p.ah=Math.max(1,H>>1);p.at=tex(p.aw,p.ah,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);gl.bindFramebuffer(gl.FRAMEBUFFER,p.ao);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,p.at,0);gl.bindFramebuffer(gl.FRAMEBUFFER,p.ms);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)p.bad=true}
  function finish(f,asp){const p=post;gl.bindFramebuffer(gl.READ_FRAMEBUFFER,p.ms);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,p.rs);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    gl.bindVertexArray(empty);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);const T=Math.tan(f/2),bind=(P,n,u,t)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(P.u(n),u)};
    gl.bindFramebuffer(gl.FRAMEBUFFER,p.ao);gl.viewport(0,0,p.aw,p.ah);gl.useProgram(p.A.p);bind(p.A,'uZ',0,p.dt);gl.uniform2f(p.A.u('uT'),T*asp,T);gl.uniform2f(p.A.u('uRes'),W,H);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,p.ct);gl.generateMipmap(gl.TEXTURE_2D);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.useProgram(p.C.p);bind(p.C,'uC',0,p.ct);bind(p.C,'uA',1,p.at);bind(p.C,'uZ',2,p.dt);gl.uniform2f(p.C.u('uRes'),W,H);gl.uniform1f(p.C.u('uDay'),day?1:0);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.CULL_FACE);gl.depthMask(true)}
  const rf=gl.createFramebuffer();let rt,rd,rw=0,rh=0,W=0,H=0,q=1,lastRef=0;
  setDay(day);
  function size(){const r=canvas.getBoundingClientRect(),small=Math.min(r.width,r.height)<500;let k=Math.min(devicePixelRatio||1,maxDpr);const px=r.width*r.height*k*k,cap=small?9e5:2.6e6;if(px>cap)k*=Math.sqrt(cap/px);k*=q;if(mode)k=1;
    const w=Math.max(2,Math.round(r.width*k)),h=Math.max(2,Math.round(r.height*k));if(w===W&&h===H)return;W=canvas.width=w;H=canvas.height=h;
    rw=w>>1;rh=h>>1;if(rt){gl.deleteTexture(rt);gl.deleteRenderbuffer(rd)}rt=tex(rw,rh,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);rd=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rd);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,rw,rh);
    gl.bindFramebuffer(gl.FRAMEBUFFER,rf);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,rt,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rd)}
  function pass(E,VP,I,flip,time,wet=0){
    gl.clear(gl.DEPTH_BUFFER_BIT);gl.bindVertexArray(empty);gl.depthMask(false);gl.useProgram(Q.p);gl.uniformMatrix4fv(Q.u('uI'),false,I);gl.uniform3fv(Q.u('uE'),E);gl.uniform1f(Q.u('uFlip'),flip);gl.uniform1i(Q.u('uMode'),mode);gl.uniform1f(Q.u('uT'),time);gl.uniform2f(Q.u('uRes'),W,H);gl.uniform1f(Q.u('uWet'),wet);gl.uniform1f(Q.u('uDay'),day?1:0);gl.uniform3fv(Q.u('uSun'),sun);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,flip?null:rt);gl.uniform1i(Q.u('uR'),1);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
    gl.useProgram(P.p);gl.uniformMatrix4fv(P.u('uVP'),false,VP);gl.uniformMatrix4fv(P.u('uL'),false,L);gl.uniform1f(P.u('uFlip'),flip);gl.uniform1f(P.u('uDay'),day?1:0);gl.uniform3fv(P.u('uSun'),sun);gl.uniform1i(P.u('uMode'),mode);gl.uniform3fv(P.u('uE'),E);gl.uniform1f(P.u('uTm'),time);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,sm);gl.uniform1i(P.u('uS'),0);gl.uniform2f(P.u('uTex'),1/2048,0);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,dm);gl.uniform1i(P.u('uD'),2);gl.uniform1f(P.u('uDyn'),life?1:0);
    ['uLp','uLc','uLa','uLb'].forEach((n,k)=>gl.uniform3fv(P.u(n),new Float32Array(LIGHTS.flatMap(l=>l[k]))));gl.uniform1fv(P.u('uLi'),new Float32Array(LIGHTS.map(l=>l[4])));
    gl.cullFace(flip?gl.FRONT:gl.BACK);all(P);gl.uniform1i(P.u('uMesh'),0);movers();
    if(!mode&&!flip){gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE);gl.depthMask(false);if(shade?.n){gl.bindVertexArray(shade.v);gl.drawArraysInstanced(gl.TRIANGLES,0,36,shade.n)}
      if(gcount){gl.bindVertexArray(gvao);for(let i=0;i<4;i++)gl.vertexAttrib4f(i+2,...[0,1,2,3].map(k=>k===i?1:0));gl.vertexAttrib3f(7,1,1,1);gl.uniform1i(P.u('uMesh'),1);gl.drawArrays(gl.TRIANGLES,0,gcount)}gl.depthMask(true);gl.disable(gl.BLEND)}
    gl.cullFace(gl.BACK)}
  return{gl,count:count+mcount/36,quality(v){q=v},crowd(v){crowd=v},setDay,live(dt){if(life)life.step(Math.min(.1,dt))},render(cam,time=0,yaw=0,pitch=0,keep=false){size();let[x,y,z,a,p,f]=cam;const asp=W/H;
      // 依螢幕比例調整取景：直式畫面放大視角並後退，超寬畫面收窄視角
      if(!mode){const o=Math.max(0,Math.min(1,(y-12)/20))*Math.max(0,Math.min(1,(z-28)/18)),k=Math.max(0,1-asp);f=Math.min(1.35,f*(1+k*.5*(1-o)));p-=k*.42*(1-o);if(asp>2)f*=.84+.16*o;
        if(o>0){const h=homeView(asp);x+=(h[0]-ROUTE[0][0])*o;y+=(h[1]-ROUTE[0][1])*o;z+=(h[2]-ROUTE[0][2])*o;a+=(h[3]-ROUTE[0][3])*o;p+=(h[4]-ROUTE[0][4])*o}}
      a+=yaw;p+=pitch;const fw=[Math.sin(a)*Math.cos(p),Math.sin(p),-Math.cos(a)*Math.cos(p)],E=[x,y,z];
      const VP=mul(persp(f,asp,.08,400),look(E,fw)),I=inv(VP);
      feed(E);moverShadow();const outside=!day&&z>-1&&y<48;if(!mode&&outside&&!(keep&&lastRef===W)){lastRef=W;gl.bindFramebuffer(gl.FRAMEBUFFER,rf);gl.viewport(0,0,rw,rh);pass(E,VP,I,1,time)}
      const fx=post&&!post.bad&&q>.65;if(fx&&(post.w!==W||post.h!==H))postSize();gl.bindFramebuffer(gl.FRAMEBUFFER,fx&&!post.bad?post.ms:null);gl.viewport(0,0,W,H);pass(E,VP,I,0,time,!mode&&outside?1:0);if(fx&&!post.bad)finish(f,asp)}}}
