# Draws Pisi's two cats, Misket and Van: one PNG sheet each and the JSON beside them (docs/design-plan.md §3.5).
#   python3 draw-pisi-pet.py [output folder]      (needs Pillow)
# The desktop reads the sheets from assets/pet/, the phone from mobile/src/assets/pet/: copy the three files to both.
# Every frame faces right; the app mirrors the animations marked "side" around "pivotX" when Pisi goes left.
import json, os, sys
import math
from PIL import Image
W,H=84,60; G=59; TOP=16
def hx(s): return tuple(int(s[i:i+2],16) for i in (1,3,5))
def mix(a,b,t): return tuple(round(a[i]+(b[i]-a[i])*t) for i in range(3))
PLUM=hx('#4b2b3f'); MAUVE=hx('#8d6592'); SUN=hx('#fff4d2'); INK=hx('#3a2534'); WH=hx('#fffdf6')
def E(cx,cy,rx,ry): return [(cx,cy,rx,ry)]
def CAP(pts,rs,n=14):   # smooth tube through points (Catmull-Rom)
    o=[]; P=[pts[0]]+pts+[pts[-1]]
    for k in range(len(pts)-1):
        a,b,c,d=P[k:k+4]
        for i in range(n+(k==len(pts)-2)):
            t=i/n
            q=[.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t**3) for j in(0,1)]
            r=rs[k]+(rs[k+1]-rs[k])*t; o.append((q[0],q[1],r,r,(k+t)/(len(pts)-1)))
    return o
def blob(es):           # union of ellipsoids -> pixel: (nx,ny,nz,t)
    m={}
    for e in es:
        cx,cy,rx,ry=e[:4]; t=e[4] if len(e)>4 else 0
        for x in range(max(0,int(cx-rx)-1),min(W,int(cx+rx)+2)):
            for y in range(int(cy-ry)-1,min(H,int(cy+ry)+2)):
                u=(x+.5-cx)/rx; v=(y+.5-cy)/ry; d=u*u+v*v
                if d<=1:
                    z=math.sqrt(1-d); h=z*min(rx,ry)
                    if (x,y) not in m or h>m[(x,y)][0]: m[(x,y)]=(h,u,v,z,t)
    return m
class F:
    def __init__(s): s.p={}; s.k={}
    def part(s,es,col,flat=0,soft=.3,dark=0,joint=None,line=.5):
        m=blob(es)
        # drop single-pixel spurs
        m={q:i for q,i in m.items() if sum(n in m for n in((q[0]-1,q[1]),(q[0]+1,q[1]),(q[0],q[1]-1),(q[0],q[1]+1)))>1}
        new={}
        for q,(h,u,v,z,t) in m.items():
            x,y=q; c=col(x+.5,y+.5,t)
            l=-.42*u-.68*v+.6*z
            if flat: l=l*(1-flat)+.55*flat
            if dark: c=mix(c,MAUVE,dark)
            if l>.86: c=mix(c,SUN,.4) if sum(c)>450 else mix(c,hx('#a9a6d6'),.42)
            elif l<.0: c=mix(c,MAUVE,.36)
            elif l<.3: c=mix(c,MAUVE,.17)
            nb=[(x-1,y),(x+1,y),(x,y-1),(x,y+1)]
            if any(n not in m for n in nb):
                if all(n in m or n in s.k for n in nb) and joint and y>joint[1]-(12 if len(joint)<5 else joint[4]):   # a limb over the body: no line at the joint, a contour further out
                    jx,jy,r0,r1=joint[:4]; e=(math.hypot(x+.5-jx,y+.5-jy)-r0)/(r1-r0)
                    c=mix(c,PLUM,line if e>=1 else line*.6 if e>.45 else .14 if e>0 else 0)
            new[q]=c; s.k[q]=.6 if (u+v>.2) else .5
        s.p.update(new); return m
    def toes(s,m,xs,a=.5):          # two short lines between the toes, rising from the paw's lower edge
        for x in xs:
            x=math.floor(x); b=max((y for X,y in m if X==x),default=None)
            if b is None: continue
            for y in(b-1,b-2): s.p[(x,y)]=mix(s.p[(x,y)],PLUM,a)
    def dot(s,x,y,c,a=1):
        q=(int(x),int(y)); s.p[q]=mix(s.p.get(q,c),c,a) if a<1 else c
    def img(s,dy=0):
        for q,w in s.k.items():          # the outline follows the whole cat's silhouette only
            x,y=q
            if any(n not in s.k for n in((x-1,y),(x+1,y),(x,y-1),(x,y+1))): s.p[q]=mix(s.p[q],PLUM,w)
        s.k={}
        im=Image.new('RGBA',(W,H+TOP))
        for (x,y),c in s.p.items():
            if 0<=x<W and 0<=y+dy+TOP<H+TOP: im.putpixel((x,y+dy+TOP),c+(255,))
        return im
C=dict(
 misket=dict(base='#fdf3e2',a='#f2a660',b='#7b5a56',nose='#40282f',eye=('#e8a02e','#ffd77a'),eye2=None,ear='#f5b3a6',tail=4.3),
 tekir=dict(base='#eeb27a',a='#c97744',b='#fdeed8',nose='#d0736c',eye=('#6f9c4e','#c5dc7e'),eye2=None,ear='#f4ae9e',tail=3.7),
 smokin=dict(base='#6a6c9c',a='#fdf4e6',b='#4d4f7c',nose='#e8929a',eye=('#d9a62f','#ffe384'),eye2=None,ear='#e0a3b0',tail=3.5),
 van=dict(base='#fffaf0',a='#ea9a62',b='#fbd9b6',nose='#ec949a',eye=('#4d93cf','#a9defa'),eye2=('#dd9c30','#ffdc85'),ear='#f7b9b0',tail=5))
def K(n): return {k:(hx(v) if isinstance(v,str) else v) for k,v in C[n].items()}
def headcol(n,cx,cy):
    k=K(n); B,A,D=k['base'],k['a'],k['b']
    def f(x,y,t):
        u=(x-cx)/16; v=(y-cy)/12.5; a=abs(u)
        if n=='misket':
            line=.17+.5*max(0,v+.55)**1.5
            if v<.12+.18*u*u and a>line:
                return D if (u>0 and a<.62-.35*(v+1) and v<-.3) or (u<0 and a<.42-.3*(v+1) and v<-.45) else A
            return B
        if n=='tekir':
            if (a/.52)**2+((v-.55)/.5)**2<1: return D
            if v<-.3:
                tip=(-.3-v)
                if a<.05+.05*tip or abs(a-.24-.05*tip)<.02+.075*tip: return A
            if a>.7 and (abs(v-.05-.25*(a-.7))<.16*(a-.66) or abs(v-.36-.1*(a-.7))<.17*(a-.66)): return A
            return B
        if n=='smokin':
            if a<.04+.13*max(0,v+.75) and v>-.75: return A
            if v>.12 and a<.62*math.sqrt(max(0,(v-.12)))+.1: return A
            return B
        if v<-.3-.25*(1-a)and a>.13+.12*(v+1): return A
        return B
    return f
def bodycol(n,cx,cy,sx,sy,front):
    k=K(n); B,A,D=k['base'],k['a'],k['b']
    def f(x,y,t):
        u=(x-cx)/sx; v=(y-cy)/sy
        if front:
            if n=='misket': return A if (u+.95)**2+(v+.15)**2*.8<.38 else D if (u-1)**2+(v+.45)**2<.24 else B
            if n=='tekir':
                if (u/.52)**2+((v+.05)/.85)**2<1: return D
                return A if abs(u)>.5 and math.sin((v*1.0-abs(u)*.35)*10)>.45 else B
            if n=='smokin': return A if (u/.55)**2+((v+.2)/.75)**2<1 else B
            return B
        if n=='misket': return A if ((u+.5)/.42)**2+((v+.55)/.75)**2<1 else D if ((u-.22)/.24)**2+((v+.85)/.55)**2<1 else B
        if n=='tekir':
            if v>.5+.1*u: return D
            for c in(-.8,-.42,-.04,.34):
                if abs(u-c+.12*(v+1)**2*.5)<.085*(1-(v+1)/1.35): return A
            return B
        if n=='smokin': return A if v>.42-.55*max(0,u-.2) and u>-.55 else B
        return B
    return f
def tailcol(n):
    k=K(n); B,A,D=k['base'],k['a'],k['b']
    return {'misket':lambda x,y,t:D if t>.74 else A,'tekir':lambda x,y,t:A if t>.9 or math.sin(t*26)>.35 else B,
            'smokin':lambda x,y,t:A if t>.8 else B,'van':lambda x,y,t:D if math.sin(t*22)>.45 and t<.85 else A}[n]
def legcol(n,foot):
    k=K(n)
    return lambda x,y,t:(k['a'] if n=='smokin' else k['b'] if n=='tekir' else k['base']) if y>foot-(4 if n!='tekir' else 3) else k['base']
def head(f,n,cx,cy,eyes='open',look=0,ear=0,fl=.45,joint=None):
    k=K(n); hc=headcol(n,cx,cy)
    for s in(-1,1):
        w=ear*s
        f.part([(cx+s*(8.6+i*.2)+w*i/12,cy-6.6-i*.8,6.2-i*.37,6.2-i*.37) for i in range(13)],hc,flat=.5)
        for i in range(8):
            for q in blob([(cx+s*(9.2+i*.2)+w*i/12,cy-8-i*.75,3.2-i*.29,3.2-i*.29)]): f.dot(*q,mix(k['ear'],MAUVE,.25*(i<2)))
    f.part([(cx,cy,15.2,12),(cx,cy+3.4,17,9)],hc,flat=fl,joint=joint,line=.42)
    # tufts of fur between the ears and on the cheeks
    cx=int(cx)+look; cy=int(round(cy)); dark=INK
    lid=dark if n!='smokin' else hx('#2d2742')
    for s in(-1,1):
        iris,lite=(k['eye2'] if s>0 and k['eye2'] else k['eye']); iris,lite=(iris if isinstance(iris,tuple) else hx(iris)),(lite if isinstance(lite,tuple) else hx(lite))
        x0=cx-10 if s<0 else cx+5; y0=cy-1
        if eyes in('open','half'):
            rows=['.###.','#####','#####','#ooo#','#olo#','.lll.'] if eyes=='open' else ['#####','#olo#','.lll.']
            yy=y0 if eyes=='open' else y0+3
            for j,r in enumerate(rows):
                for i,ch in enumerate(r):
                    if ch!='.': f.dot(x0+i,yy+j,{'#':dark,'o':iris,'l':lite}[ch])
            if eyes=='open':
                f.dot(x0+1,y0+1,WH);f.dot(x0+2,y0+1,WH);f.dot(x0+1,y0+2,WH);f.dot(x0+3,y0+3,dark);f.dot(x0+2,y0+3,dark)
                f.dot(x0+3,y0+4,WH,.7)
                f.dot(x0-1 if s<0 else x0+5,y0,dark,.75)
        else:
            # on the tuxedo's dark mask closed eyes are drawn light
            ln=hx('#f7e6cf') if n=='smokin' else dark
            pts=[(0,0),(1,1),(2,1),(3,1),(4,0)] if eyes=='closed' else [(0,2),(1,1),(2,0),(3,1),(4,2)]
            for i,j in pts: f.dot(x0+i,y0+3+j-(eyes!='closed'),ln)
    for s in(-1,1):          # blush, whiskers
        for i in range(4):
            for j in range(2):
                x=cx-14+i if s<0 else cx+10+i
                if (i+j) and (x,cy+6+j) in f.p and not(i==3 and j==1): f.dot(x,cy+6+j,hx('#f58f86'),.42)
    N=k['nose']
    for x in(-2,-1,0,1): f.dot(cx+x,cy+4,N)
    f.dot(cx-1,cy+5,N);f.dot(cx,cy+5,N); f.dot(cx-1,cy+4,mix(N,WH,.4))
    mo=mix(N,dark,.55)
    if eyes=='happy':
        for x in(-4,3): f.dot(cx+x,cy+6,mo)
        for x in range(-3,3): f.dot(cx+x,cy+7,mo)
        for x in(-2,-1,0,1): f.dot(cx+x,cy+8,hx('#e77f7c'))
        for x in(-1,0): f.dot(cx+x,cy+9,mo)
        for x in(-2,1): f.dot(cx+x,cy+9,mo,.6)
    else:
        for x,y in((-1,6),(0,6),(-2,7),(-3,7),(1,7),(2,7),(-4,6),(3,6)): f.dot(cx+x,cy+y,mo)
def walk(n,i,N=8):
    f=F(); k=K(n); r=k['tail']; ph=i/N; bob=.8*math.cos(4*math.pi*ph)
    by=43+bob*.6; w=math.sin(2*math.pi*ph)
    f.part(CAP([(11,by),(7,by-6),(8+w*.8,by-12),(6.4+w*1.8,by-17.5)],[r*.75,r,r*1.05,r*.7]),tailcol(n))
    def leg(hx_,p,far):
        q=(ph+p)%1
        if q<.6: x=5*(1-2*q/.6)*.62; l=0         # on the ground, moving back
        else:
            s=(q-.6)/.4; x=5*(-1+2*s)*.62; l=3.4*math.sin(math.pi*s)
        fx=hx_+x; fy=G-2.2-l
        m=f.part(CAP([(hx_,by+4),(hx_+x*.35+(.8 if l else 0),(by+4+fy)/2+1),(fx,fy)],[4,3.1,2.8])+[(fx+1.1,fy+.3,3.7,2.5)],legcol(n,fy+2),dark=.26 if far else 0,flat=.35,joint=(hx_,by+3,5,8),line=.55)
        px=math.floor(fx+1.1); f.toes(m,(px-1,px+2),.35 if far else .5)
    leg(20,.5,1); leg(38,0,1)
    body=[(17+j*.5,by+.7*math.sin(j/30*math.pi),10.2,9.7-.5*math.sin(j/30*math.pi)) for j in range(31)]+[(32+j*.35,by-j*.12,10,9.6) for j in range(12)]+[(35.8+j*.35,by-1.3-j*.6,10-j*.06,9.6-j*.05) for j in range(16)]
    f.part(body,bodycol(n,24,by,17,9.6,False),flat=.15)
    leg(14.5,0,0); leg(34.5,.5,0)
    # near legs' tops melt into the body: redraw them below the belly line only
    head(f,n,45,27+.8*math.cos(4*math.pi*ph-.9),look=1,ear=.5*w,joint=(37,37,7,12,11))
    return f.img()
def sit(n,eyes='open',br=0,tl=0,dy=0,ear=0,paws=0,sq=0,knead=0,lift=0,look=0,cap=None):
    f=F(); k=K(n); r=k['tail']; cx=30
    f.part(CAP([(37,54.5),(45,55-abs(tl)*.2),(51+tl*.3,50),(50.4+tl*.9,43),(53+tl*1.6,38.5)],[r*.8,r,r*1.05,r*1.05,r*.7]),tailcol(n))
    bc=bodycol(n,cx,46,12.5,12,True)
    f.part([(cx,37+br*.5+j*.7,10.6+3*(j/20)**1.4,9-j*.05) for j in range(21)],bc,flat=.15)
    for s in(-1,1):
        m=f.part([(cx+s*10.5,56.3,5.2,2.9)],legcol(n,58),flat=.4,joint=(cx+s*6,58,2,4),line=.5); f.toes(m,(17,20) if s<0 else (39,42))
    for s in(-1,1):
        if paws or s==lift: pass
        else:
          m=f.part(CAP([(cx+s*3.7,46),(cx+s*3.6,55.6)],[3.1,3.1])+[(cx+s*3.8,56.4,3.8,2.7)],(lambda x,y,t:k['b'] if n=='tekir' else k['a'] if n=='smokin' else k['base']),flat=.45,joint=(cx+s*3.7,41,5.5,8.5),line=.55); f.toes(m,(25,27) if s<0 else (32,34))
    head(f,n,cx+look*.5,26+br+sq,eyes,look=look,ear=ear,joint=(cx,40,7,11.5,11))
    if paws:
        for s in(-1,1):
            hy=(47,47,46,46)[paws]-(1 if knead==s else 0); px=cx+s*5
            m=f.part(CAP([(cx+s*9.4,42),(cx+s*9.9,44.6),(cx+s*7,hy-1.6)],[2.8,2.9,2.8])+[(px,hy+.5,4.5,4.2,1)],lambda x,y,t:(k['b'] if t>.8 else k['base']) if n=='tekir' else (k['a'] if t>.8 else k['base']) if n=='smokin' else k['base'],flat=.5,joint=(cx+s*9.6,40.5,4.5,7),line=.5)
            pk=hx('#f59aa0'); bot={x:max(y for X,y in m if X==x) for x,_ in m}
            for x in((22,23,24,25,26,27) if s<0 else (32,33,34,35,36,37)):      # rosy toe tips
                for d,a in((1,.42),(2,.26)):
                    q=(x,bot[x]-d)
                    if q in m: f.p[q]=mix(f.p[q],pk,a)
            f.toes(m,(23,26) if s<0 else (33,36),.4)
    return f
def heart(f,x,y,c):
    for i,r in enumerate(('.##.##.','#######','#######','.#####.','..###..','...#...')):
        for j,ch in enumerate(r):
            if ch=='#': f.dot(x+j,y+i,mix(c,WH,.45) if (i,j)==(1,1) else c)
def sleep(n,i):
    f=F(); k=K(n); r=k['tail']; b=(0,.6,1,.6)[i]
    f.part([(20+j*.5,49-b*.4,14.8,10+b) for j in range(21)],bodycol(n,25,49,19,10,False),flat=.1)
    head(f,n,42,46+b*.4,'closed',ear=.3,joint=(27,55,7,13,15))
    m=f.part([(27,56.4,5.4,2.7)],legcol(n,58),flat=.4,joint=(34,56,5,8)); f.toes(m,(27,30))
    f.part(CAP([(6,49),(7,55),(14,56),(21,55.7)],[r*.6,r*.8,r*.8,r*.6]),tailcol(n),joint=(5,48,4,7.5))
    z=hx('#5a78b8')
    for zx,zy,s in ([(56,24,4)],[(57,21,4)],[(56,24,4),(60,14,5)],[(57,21,4),(61,11,5)])[i]:
        for t in range(s): f.dot(zx+t,zy,z);f.dot(zx+t,zy+s-1,z);f.dot(zx+s-1-t,zy+t,z)
    return f.img()
def happy(n,i):
    d=(0,3,5,5,3,0)[i]; f=sit(n,'happy',tl=(0,1,2,0,-2,-1)[i],ear=(0,.8,1,1,.5,0)[i],paws=(1,2,3,3,2,1)[i],sq=(1,0,0,0,0,1)[i],knead=(0,-1,1,-1,1,0)[i])
    im=f.img(-d); g=F(); 
    if 0<i<5: heart(g,55,16-i*2,hx('#e8707c')); heart(g,3,24-i*2,hx('#e8a24a'))
    h=g.img(); im.alpha_composite(h); return im

def tongue_mouth(f,cx,cy,big):                     # yawn: an open mouth with tongue and two small fangs
    rx,ry=((2,1.4),(3.1,2.7))[big]; my=cy+(8,8.9)[big]
    for q in blob([(cx,my,rx+.9,ry+.8)]): f.dot(*q,hx('#6b2f3f'))
    for q in blob([(cx,my,rx,ry)]): f.dot(*q,hx('#8f3b4c'))
    for q in blob([(cx,my+ry*.55,rx*.8,ry*.5)]): f.dot(*q,hx('#ee8f92'))
    if big:
        for x in(-3,2): f.dot(cx+x+(x<0),int(my-ry)+1,WH)
def yawn(n,i):
    e,m,sq=(('half',0,0),('closed',1,-.6),('closed',2,-1.6),('closed',2,-2),('closed',2,-1.6),('closed',1,-.6),('half',0,0),('open',0,0))[i]
    f=sit(n,e,sq=sq,ear=(0,.6,1.4,1.6,1.4,.6,0,0)[i])
    if m: tongue_mouth(f,30,int(round(26+sq)),m-1)
    return f.img()
def lookd(n,i):
    l=(0,-1,-2,-2,0,1,2,2)[i]; return sit(n,look=l,ear=l*.5,tl=(0,.8,1.2,.8,0,-.8,-1.2,-.8)[i]).img()
def arm(f,n,pts,paw,up):
    k=K(n); m=f.part(CAP(pts,[2.9,3,3])+[(paw[0],paw[1],4.4,4.1,1)],lambda x,y,t:k['base'],flat=.5,joint=(pts[0][0],pts[0][1]-1,3.5,6,40),line=.5)
    x0=int(paw[0])
    if up:
        for x in(x0-2,x0+1):
            t=min(y for X,y in m if X==x)
            for y in(t+1,t+2): f.p[(x,y)]=mix(f.p[(x,y)],PLUM,.42)
def groom(n,i):
    k=K(n)
    if i<4:                                         # licks the paw
        u=(0,1,0,1)[i]; f=sit(n,'closed',lift=1,look=1,sq=u*.6)
        arm(f,n,[(39,43),(41,43.5),(38,40)],(35.4,38.4-u),0)
        for x in(30,31,32):
            for y in range(34+u,36+u): f.dot(x,y,hx('#ee8f92') if y<35+u else hx('#d9707a'))
    else:                                           # wipes the cheek and the ear
        y=(29,31.5,34,31.5)[i-4]; f=sit(n,'closed',lift=1,look=1,ear=.9,sq=(3.4,3,2.4,3)[i-4])
        arm(f,n,[(39,43.5),(43.6,42.5),(43,y+4)],(40.8,y),1)
    return f.img()
def quad(n,hip,sho,feet,hd,tail,eyes='open',ear=0,look=1,dy=0,front=None):
    """side view: hip and shoulder centres, feet = (rear near, rear far, front near, front far) as (x,y)"""
    f=F(); k=K(n); r=k['tail']; (ax,ay),(bx,by)=hip,sho
    f.part(CAP(tail,[r*.75,r,r*1.05,r*.7]),tailcol(n))
    def leg(o,ft,far,kn):
        hx_,hy=o; x,y=ft
        m=f.part(CAP([(hx_,hy+3),((hx_+x)/2+kn,(hy+3+y)/2+.5),(x,y)],[4,3.2,2.8])+[(x+1.1,y+.3,3.7,2.5)],legcol(n,y+2),dark=.26 if far else 0,flat=.35,joint=(hx_,hy+2,5,8),line=.55)
        p=math.floor(x+1.1); f.toes(m,(p-1,p+2),.35 if far else .5)
    leg((ax+4,ay),feet[1],1,-1); leg((bx+2,by),feet[3],1,1)
    slope=lambda x:ay+(by-ay)*max(0,min(1,(x-ax)/(bx-ax)))
    bc=bodycol(n,(ax+bx)/2-1,43,17,9.6,False)
    slope=slope if not front else (lambda x:ay+(by-ay)*(lambda t:t*t*(3-2*t))(max(0,min(1,(x-ax)/(bx-ax)))))
    body=[(ax+2+(bx-ax-3)*j/30,slope(ax+2+(bx-ax-3)*j/30),9.8,9.4-.5*math.sin(j/30*math.pi)) for j in range(31)]
    nx,ny=hd[0]-3,hd[1]+7
    body+=[(bx-2+(nx-bx+2)*j/15,by+(ny-by)*j/15,9.6,9.2) for j in range(16)]
    f.part(body,lambda x,y,t:bc(x,y-slope(x)+43,t),flat=.15)
    leg((ax-1,ay),feet[0],0,-1)
    if not front: leg((bx-1,by),feet[2],0,1)
    head(f,n,hd[0],hd[1],eyes,look=look,ear=ear,joint=(hd[0]-8,hd[1]+10,7,12,11))
    if front: leg((bx,by),feet[2],0,1)
    return f
def run(n,i):
    h,rear,fr,rl,fl,p,e=((3,-8,8,5,5,0,1),(1,-7,5,6,0,.6,.8),(0,1,-3,5,0,1,.3),(2.5,6,-6,4,4,0,.2),(.5,5,-1,0,6,-.6,.4),(1.5,-4,6,0,7,-.8,.8))[i]
    g=G-2.2; hy=44-h+p*1.2; sy=43-h-p*1.2
    return quad(n,(15,hy),(35,sy),[(15+rear,g-rl-h*.4*(rl>0)),(19+rear,g-rl*.8-h*.4*(rl>0)),(35+fr,g-fl-h*.4*(fl>0)),(39+fr,g-fl*.8-h*.4*(fl>0))],(46,27-h+p),
        [(11,hy),(6,hy-3),(5+e,hy-8-p),(3.6+e*1.5,hy-13-p*2)],ear=-.6).img()
def jump(n,i):
    g=G-2.2
    T=lambda y,a=0:[(11,y),(7,y-6),(8+a*.8,y-12),(6.4+a*1.8,y-17.5)]
    if i in(0,1,6):
        c=(4,6,5)[i if i<2 else 2]; w=(0,1.5,0)[i if i<2 else 2]
        return quad(n,(15,43.5+c*.8),(34.5,43+c),[(14,g),(20,g),(35,g),(39,g)],(45,27+c*1.2),T(44+c*.8,w-1),eyes='open' if i!=6 else 'closed',ear=.3).img()
    if i==7: return quad(n,(15,43),(34.5,43),[(14.5,g),(20,g),(34.5,g),(38,g)],(45,27),T(43),'happy').img()
    h,rx,ry,fx,fy,p=((5,-7,2,7,5,-3),(12,-6,2,5,2,-2),(15,2,1,-1,1,0),(8,1,4,5,-3,2.5))[i-2]
    hy=43-h-p*.6; sy=43-h+p*.6
    return quad(n,(15,hy),(34.5,sy),[(15+rx,min(g,hy+12+ry)),(19+rx,min(g,hy+11+ry)),(35+fx,min(g,sy+11-fy*.6)),(39+fx,min(g,sy+10-fy*.6))],(45.5,27-h+p),T(hy,(-1,0,1,2)[i-2]),eyes='happy' if i==4 else 'open',ear=.6).img()
def stretch(n,i):          # chest to the floor, rump up, forelegs flat ahead of the chin
    q=(0,.4,.85,1,1,1,.7,.25)[i]; w=(0,0,0,1,-1,1,0,0)[i]; g=G-2.2
    return quad(n,(15,43-q*2.5),(34.5+q*4.5,43+q*7.6),[(14.5-q*1.5,g),(20-q*1.5,g),(34.5+q*20,g),(38+q*21.5,g)],(45+q*3,27+q*12+(w==1)*.6),
        [(11,43-q*2.5),(6.6,36-q*3),(8.4+w*.9,29-q*4),(6.6+w*2.2,24-q*5)],eyes='open' if q<.3 else 'half' if q<.8 else 'closed',ear=-.5*q,front=q>.6).img()
def ball(im,x,a,y=0):
    f=F(); c=hx('#dc6f82'); lt=hx('#f3a5ae'); r=6
    X,Y=x,G-r+.4-y
    m=f.part([(X,Y,r,r)],lambda *q:c,flat=.3)
    for (px,py) in list(m):
        u=px+.5-X; v=py+.5-Y; p=u*math.cos(a)+v*math.sin(a); q=-u*math.sin(a)+v*math.cos(a)
        if math.hypot(u,v)<r-1 and (abs(q-p*p*.09+2.2)<.55 or abs(q-p*p*.09-.6)<.55 or abs(p+q*q*.08-2.4)<.5 and q>1): f.p[(px,py)]=lt
    o=f.img(); im.alpha_composite(o); return im
def play(n,i):             # the ball lies right under the chin, within a normal leg's reach
    g=G-2.2; c,fx,fy,bx,a,w=((4,35,0,56,0,0),(5,35,0,56,0,1.4),(5,35,0,56,0,-1.4),(3.5,42,7,56,0,0),(4.5,45.5,3,59,.5,1),(3.5,43,0,70,2.6,1),(4,38,0,67,2,0),(4,35,0,60,.8,-1))[i]
    f=quad(n,(15,43+c*.6),(34.5,43+c),[(14,g),(20,g),(fx,g-fy),(39,g)],(45,26.4+c*.7),[(11,43+c*.6),(7,37+c*.6),(8+w*.6,31),(6.4+w*1.5,25.5)],eyes='happy' if i==5 else 'open',ear=(.2,.8,-.4,.5,.8,.4,.2,.2)[i],look=2)
    return ball(f.img(),bx,a)
def fx(im,strokes=(),puffs=()):
    d=F()
    for x,y,l in strokes:
        for t in range(l): d.p[(x+t,y)]=hx('#b8a6b6') if t>l//3 else hx('#d5c8d0')
    for x,y,r_ in puffs:
        for q in blob([(x,y,r_,r_)]): d.p[q]=hx('#d8c6b4') if q[1]<y else hx('#bda893')
    o=d.img(); im.alpha_composite(o); return im
def ready(n,i):            # crouched, rump wiggling
    c=(4,7,7.4,6.5)[i]; w=(0,1.3,-1.3,0)[i]; g=G-2.2
    return quad(n,(17+w*.8,43+c*.55),(37,43+c),[(16,g),(22,g),(38,g),(42,g)],(48,27+c*1.15),[(13+w*.8,44+c*.5),(8.5,41+c*.4),(5+w,39),(3.5+w*2,35)],ear=-.3).img()
def dash(n,i):             # low and long, tail streaming
    h,rear,fr,rl,fl,p=((2.4,-9,9,4,3.5,0),(1,-7,5,5,0,.6),(.4,1,-3,4,0,1),(2,7,-7,3,4,0),(.5,5,-2,0,5,-.6),(1.4,-5,7,0,5,-.8))[i]
    g=G-2.2; hy=46.5-h+p; sy=46-h-p; t=(0,1,1.6,.6,-.6,-.8)[i]
    im=quad(n,(21,hy),(42,sy),[(20+rear,g-rl-h*.4*(rl>0)),(24+rear,g-rl*.8-h*.4*(rl>0)),(42+fr,g-fl-h*.4*(fl>0)),(46+fr,g-fl*.8-h*.4*(fl>0))],(54,31.5-h+p),
        [(17,hy-1),(12,hy-3),(7.4,hy-3.5-t),(3.6,hy-5-t*2)],ear=-1).img()
    return fx(im,[((0,4,1,6,2,0)[i],24,9),((5,0,3,1,6,3)[i],33,7),((1,3,0,5,2,6)[i],52,6)])
def skid(n,i):             # brakes: weight back, forelegs stiff, dust; then the rump catches up
    g=G-2.2
    if i<5:
        w=(0,.8,-.6,.5,-.3)[i]; hy=(48,50,50.4,50,49)[i]
        im=quad(n,(19,hy),(37,44.5+w*.6),[(26,g),(30,g),(47.5,g),(51.5,g)],(46+w*.5,27.5+w),[(14,hy),(8.6,hy-4),(8+w,hy-11),(11+w*2,hy-16)],ear=.5,eyes='open').img()
        P=(((57,57,1.6),),((58,56,2.6),(62,57,1.6)),((59,55.4,3),(64,56.6,2.2),(35,57.4,1.4)),((61,54.6,2.6),(66.5,56,2.4),(36,57,1.6)),((63,53.6,1.7),(69,55,1.7)))[i]
        return fx(im,[((8,4,4,8,0)[i],58,(8,12,11,6,0)[i])],P)
    if i==5: return fx(quad(n,(18,40),(37,45),[(19,g-4),(23,g-3),(41,g),(45,g)],(48,30.5),[(14,39),(10,33),(12,27),(16,23.5)],ear=.8,eyes='closed').img(),(),((70,53,1),))
    if i==6: return quad(n,(17,46),(36,44.5),[(16.5,g),(22,g),(37,g),(41,g)],(46.5,28.5),[(13,46),(8.6,40),(9,34),(7,29)],ear=-.5,eyes='closed').img()
    return quad(n,(16,43),(35,43),[(15.5,g),(21,g),(35.5,g),(39,g)],(45.5,27),[(12,43),(8,37),(9,31),(7.4,25.5)],eyes='happy').img()
def omouth(f,cx,cy):                                # a small surprised mouth
    for q in blob([(cx,cy+7.6,1.9,1.7)]): f.dot(*q,hx('#7b3444'))
def dangle(n,st=1,lean=0,ph=0,eyes='open',ear=0,o=False,tuck=0):
    """held by the scruff: a long limp body below the head; lean swings it aside"""
    f=F(); k=K(n); r=k['tail']; cx=32; hy=26-15*st; L=19*st+3; y0=hy+13
    off=lambda y:lean*(max(0,(y-y0+4)/26))**1.35; s1=math.sin(ph); c1=math.cos(ph)
    by=y0+L; hx_=cx+off(by)
    f.part(CAP([(hx_+5,by),(hx_+11,by+5),(hx_+15+s1+lean*.15,by+.5),(hx_+14.6+s1*2+lean*.3,by-6)],[r*.8,r,r,r*.7]),tailcol(n))
    bc=bodycol(n,cx,(y0+by)/2,11.5,L/2+8,True)
    f.part([(cx+off(y0+L*j/20),y0+L*j/20,8.8+1.9*(j/20)**1.5,8.4) for j in range(21)],lambda x,y,t:bc(x-off(y),y,t),flat=.15)
    for s in(-1,1):                                  # hind legs
        x=hx_+s*5.4; fx=x+s*.9+lean*.28+s1*.7; fy=min(by+10.4-tuck+(c1*s)*.6,G-2.6)
        m=f.part(CAP([(x,by+2),((x+fx)/2+s*.6,(by+2+fy)/2),(fx,fy-1)],[4.4,3.6,3])+[(fx,fy,3.9,2.8)],legcol(n,fy+2),flat=.35,joint=(x,by,5,8),line=.5)
        p=int(fx); f.toes(m,(p-2,p+1),.42)
    head(f,n,cx,hy,eyes,ear=ear,joint=(cx,hy+14,7,11.5,11))
    if o: omouth(f,cx,int(round(hy)))
    for s in(-1,1):                                  # limp forelegs
        ax=cx+s*7+off(y0+3); ay=y0+3.4; px=cx+s*6.2+off(y0+13)+lean*.12-s1*.4; py=y0+12.6*min(1,.5+st*.5)+c1*s*.5
        m=f.part(CAP([(ax,ay),(ax+s*1.2+lean*.05,(ay+py)/2),(px,py-1)],[2.9,2.9,2.8])+[(px,py,4,3.5)],lambda x,y,t:k['base'],flat=.5,joint=(ax,ay-1.5,4.5,7),line=.5)
        p=int(px); f.toes(m,(p-2,p+1),.42)
    return f
def lift(n,i):
    if i==0:
        f=sit(n,sq=-1.4,ear=1.2,tl=1); omouth(f,30,25); return f.img()
    return dangle(n,(0,.5,1.06,1)[i],ph=i*.8,ear=(0,1.2,1,.4)[i],o=i<3).img()
def held(n,i): return dangle(n,lean=(0,1.6,2.4,1.6,0,-1.6,-2.4,-1.6)[i],ph=i*math.pi/4,eyes='closed' if i==6 else 'open',ear=.4).img()
def swing(n,i):                                       # frames 0-1: gentle, 2-3: strong; the page picks by speed
    return dangle(n,lean=(-6,-7.2,-12,-13.4)[i],ph=(0,2.2,.6,2.8)[i],ear=(.4,.6,1.4,1.6)[i],o=i>1,tuck=(0,0,1,1.4)[i]).img()
def fall(n,i):
    w=(0,1,0,-1)[i]; v=(1,0,-1,0)[i]
    f=quad(n,(17,39),(36.5,39),[(8+w,49+v),(13-w,48-v),(48+w,48-v),(52-w,46.5+v)],(47,25),[(13,38),(8.6,32),(10+w*1.4,25),(7.6+w*2.4,19)],ear=1.3)
    return quad_img(f)
def quad_img(f):
    omouth(f,48,25); return f.img()
def land(n,i):
    g=G-2.2; c,sp,e=((6,5,'closed'),(7.2,6,'closed'),(-2.5,0,'open'),(2,1,'open'),(.6,0,'closed'),(.6,0,'closed'),(0,0,'happy'))[i]
    lk=(0,0,0,0,-2,2,0)[i]
    f=quad(n,(16,43+c*.9),(35.5,43+c),[(14.5-sp,g-(i==2)*2),(20.5-sp*.6,g-(i==2)*2),(35.5+sp,g-(i==2)*2),(39.5+sp*1.1,g-(i==2)*2)],(45.5+lk*.6,27+c*1.35),
        [(12,43+c*.8),(7.6,37+c*.5),(8.6,31+c*.3),(7+lk*.6,25.5+c*.2)],eyes=e,look=1+lk,ear=(1.2,1.4,.6,.2,-1.4,1.4,0)[i])
    P=(((4,57,2),(62,57,2.2)),((3,55,2.6),(66,55.4,2.8),(71,57,1.6)),((3,53,1.7),(70,53.5,2),(76,55.6,1.4)),((74,52.4,1.1),))
    return fx(f.img(),(),P[i] if i<4 else ())
ANIM=[('walk',8,95,walk),('idle',4,340,lambda n,i:sit(n,br=(0,.5,1,.5)[i]).img()),('blink',4,80,lambda n,i:sit(n,('open','half','closed','half')[i]).img()),
 ('tail',8,120,lambda n,i:sit(n,tl=(0,1.5,2.5,1.5,0,-1.5,-2.2,-1)[i],ear=(i==2)*1).img()),('sleep',4,560,sleep),('happy',6,110,happy),
 ('look',8,260,lookd),('groom',8,190,groom),('yawn',8,190,yawn),('stretch',8,230,stretch),('run',6,75,run),('jump',8,95,jump),('play',8,150,play),('ready',4,120,ready),('dash',6,60,dash),('skid',8,115,skid),('lift',4,90,lift),('held',8,170,held),('swing',4,130,swing),('fall',4,80,fall),('land',7,110,land)]
# Which rows go on repeating; the others play a number of rounds and stay on their last frame.
LOOPS={'walk','idle','tail','sleep','groom','run','play','dash','held','swing','fall'}
SIDE={'walk','run','jump','play','stretch','ready','dash','skid','swing','fall','land'}
if __name__=='__main__':
    out=sys.argv[1] if len(sys.argv)>1 else os.path.dirname(os.path.abspath(__file__))
    for n in('misket','van'):
        S=Image.new('RGBA',(W*8,(H+TOP)*len(ANIM)))
        for y,(a,c,d,fn) in enumerate(ANIM):
            for x in range(c): S.paste(fn(n,x),(x*W,y*(H+TOP)))
        # The same pixels with a palette: a sheet has far fewer than 256 colours.
        colours=[c for _,c in S.getcolors(1<<20)]; at={c:j for j,c in enumerate(colours)}
        flat=Image.new('P',S.size); flat.putdata([at[c] for c in S.getdata()]); flat.putpalette([v for c in colours for v in c[:3]])
        flat.save(os.path.join(out,'pisi-pet-'+n+'.png'),optimize=True,transparency=bytes(c[3] for c in colours))
    rows={}
    for y,(a,c,d,fn) in enumerate(ANIM):
        parts=(('swing',0,2),('fling',2,2)) if a=='swing' else ((a,0,c),)      # one drawn row, two animations
        for name,start,count in parts: rows[name]=dict(row=y,start=start,frames=count,frameDurationMs=d,loop=a in LOOPS,side=a in SIDE)
    sheet=dict(frameWidth=W,frameHeight=H+TOP,columns=8,rows=len(ANIM),displayScale=1,pivotX=32,gripX=32,gripY=20,body=dict(left=6,width=56,height=50),animations=rows)
    text=json.dumps(sheet,indent=4)
    open(os.path.join(out,'pisi-pet-sheet.json'),'w').write(text+chr(10))
