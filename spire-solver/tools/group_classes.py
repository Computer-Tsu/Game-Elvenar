"""Group per-pattern opener results (from gen_class_wins.js output ./out/classesK.json) into C/W/N count classes and write web/classes.js."""
import json
res={}
for K in range(3,8):
    d=json.load(open(f'./out/classes{K}.json'))
    g={}
    for r in d['out']:
        c=r['pat'].count('C');w=r['pat'].count('W');n=r['pat'].count('N')
        e=g.setdefault((c,w,n),{'c':c,'w':w,'n':n,'p':0,'lo':9,'hi':0,'pw':0})
        e['p']+=r['p'];e['lo']=min(e['lo'],r['win']);e['hi']=max(e['hi'],r['win']);e['pw']+=r['p']*r['win']
    rows=[{'c':e['c'],'w':e['w'],'n':e['n'],'p':round(e['p'],5),'lo':round(e['lo'],4),'hi':round(e['hi'],4),'avg':round(e['pw']/e['p'],4)} for e in g.values()]
    rows.sort(key=lambda x:(-x['c'],-x['w']))
    res[K]=rows
open('../web/classes.js','w').write('/* Opener result classes per option count. */\nwindow.CLASSES='+json.dumps(res,separators=(',',':'))+';\n')
