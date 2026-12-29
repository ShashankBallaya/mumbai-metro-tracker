"""Street drawings for the exit maps (/experiments/exits/), from OpenStreetMap (ODbL).
Usage: python -X utf8 -I scripts/build-exit-streets.py <folder with marol.json and csmt.json from the Overpass API> src/data/exit-streets.json
One metre grid per station: x east, y north of `c`. The SVG is 360 wide (one phone pixel each)."""
import json,sys,math
S,OUT=sys.argv[1:3]
ST={
 'marol-naka':dict(src='marol',c=(19.1085,72.879),box=(-215,-185,175,185),bar=[(-41,-118),(-43,-90),(-55,32),(-59,78)],
   # A1, A2: open map. B1, B2: read from MMRCL's printed station map, matched on A1 and A2 (about 15 m).
   pts=dict(A1=[(-28,-55)],A2=[(-74,-11)],B1=[(-29,39)],B2=[(-81,47)]),labels=[('Marol Fire Brigade',-140,112),('Andheri Kurla Road',92,-92,21),('Marol Maroshi Road',-37,120,84),('Line 1 station',60,-6,21)]),
 'csmt':dict(src='csmt',c=(18.941,72.833),box=(-262,-300,338,262),bar=[(-168,25),(-116,-14),(80,-160),(92,-172)],
   pts=dict(A2=[(141,-114)],A3=[(125,-128),(119,-105)],B1=[(-121,113),(-89,87)],B2=[(-135,89)]),labels=[('CSMT trains',262,-20),('BMC head office',84,-34),('Cama Hospital',-2,196),('Azad Maidan',-90,-150),('Mahapalika Marg',-28,50,-37)]),
}
W={'primary':12,'trunk':12,'secondary':10,'tertiary':8,'residential':5,'unclassified':5,'service':2.6,'living_street':4,'footway':1.1,'pedestrian':3,'steps':1.6}
res={}
for k,s in ST.items():
    E=json.load(open(f"{S}/{s['src']}.json",encoding='utf8'))['elements']; c=s['c']; x0,y0,x1,y1=s['box']; f=360/(x1-x0); H=round((y1-y0)*f)
    P=lambda x,y:(round((x-x0)*f,1),round((y1-y)*f,1)); m=lambda p:((p['lon']-c[1])*105200,(p['lat']-c[0])*111320)
    def geoms(e):
        if 'geometry' in e: yield [m(p) for p in e['geometry']]
        for q in e.get('members',[]):
            if q.get('role')=='outer' and q.get('geometry'): yield [m(p) for p in q['geometry']]
    inside=lambda g:max(p[0] for p in g)>x0 and min(p[0] for p in g)<x1 and max(p[1] for p in g)>y0 and min(p[1] for p in g)<y1
    d=lambda g:'M'+'L'.join(f'{a:g} {b:g}' for a,b in (P(*p) for p in g))
    park=[];bld=[];road={};l1=[];plat=[]
    for e in E:
        t=e.get('tags',{})
        for g in geoms(e):
            if not inside(g): continue
            if t.get('leisure') in('park','garden','pitch','recreation_ground','common','playground','sports_centre'): park.append(d(g)+'z')
            elif t.get('railway')=='platform' and t.get('train')=='yes': plat.append(d(g)+'z')
            elif 'building' in t and t.get('public_transport')!='station': bld.append(d(g)+'z')
            elif t.get('highway') in W and t.get('layer')!='-1' and t.get('tunnel')!='yes': road.setdefault(t['highway'],[]).append(d(g))
            elif t.get('railway')=='subway' and 'Line 1' in t.get('name',''): l1.append(d(g))
    st1=[d(g)+'z' for e in E if e['id']==311841876 for g in geoms(e)]
    l3=[[m(p) for p in e['geometry']] for e in E if e.get('tags',{}).get('railway')=='subway' and 'ine 3' in e['tags'].get('name','').replace('Line-3','Line 3')][0]
    near=[p for p in l3 if x0-400<p[0]<x1+400 and y0-400<p[1]<y1+400]
    o=[f'<path class="xp" d="{"".join(park)}"/>',f'<path class="xb" d="{"".join(bld)}"/>',f'<path class="xt" d="{"".join(plat)}"/>' if plat else '']
    for h in sorted(road,key=lambda h:W[h]): o.append(f'<path class="xr{" xr--foot" if h in("footway","steps") else ""}" stroke-width="{max(1,W[h]*f*1.15):.1f}" d="{"".join(road[h])}"/>')
    if l1: o.append(f'<path class="x1" d="{"".join(l1)}"/><path class="x1s" d="{"".join(st1)}"/>')
    names=''.join(f'<text x="{P(a,b)[0]:g}" y="{P(a,b)[1]:g}"'+(f' transform="rotate({r[0]*(1 if k=="marol-naka" else -1)} {P(a,b)[0]:g} {P(a,b)[1]:g})"' if r else '')+f'>{n}</text>' for n,a,b,*r in s['labels'])
    res[k]=dict(h=H,mpp=round(1/f,3),line=d(near),bar=d(s['bar']),names=names,pts={e:[P(*p) for p in q] for e,q in s['pts'].items()},
      ll={e:[round(c[0]+q[0][1]/111320,5),round(c[1]+q[0][0]/105200,5)] for e,q in s['pts'].items()},svg=''.join(o))
    print(k,H,len(res[k]['svg'])//1024,'KB',res[k]['pts'])
json.dump(res,open(OUT,'w',encoding='utf8',newline='\n'),separators=(',',':'))
