import itertools, sys, json, collections
import numpy as np
import os; HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
def run(K, opener, symmetric):
    N=5
    A=np.array(list(itertools.product(range(K),repeat=N)),dtype=np.int8)
    def fb_codes(g, ans, slots):
        u=len(slots); sub=ans[:,list(slots)]
        solved=(sub==np.array(g,dtype=np.int8)); code=np.zeros(len(ans),dtype=np.int32)
        for i in range(u):
            inrem=np.zeros(len(ans),dtype=bool)
            for j in range(u): inrem |= (~solved[:,j]) & (sub[:,j]==g[i])
            code=code*3+np.where(solved[:,i],0,np.where(inrem,1,2))
        return code
    def best_k(S,slots):
        best=0
        for g in itertools.product(range(K),repeat=len(slots)):
            k=len(np.unique(fb_codes(g,S,slots)))
            if k>best: best=k
        return best
    slots=tuple(range(N)); codes=fb_codes(opener,A,slots)
    classes=collections.defaultdict(list)
    for code in np.unique(codes):
        x=int(code); d=[]
        for _ in range(N): d.append(x%3); x//=3
        d=d[::-1]
        key=(d.count(0),d.count(1),d.count(2)) if symmetric else tuple(d)
        classes[key].append(int(code))
    out=collections.defaultdict(float); fresh=0
    for key,cl in classes.items():
        rep=cl[0]; S=A[codes==rep]
        x=rep; d=[]
        for _ in range(N): d.append(x%3); x//=3
        d=d[::-1]
        u=tuple(i for i in range(N) if d[i]!=0)
        win=1.0 if not u else best_k(S,u)/len(S)
        p=len(cl)*len(S)/len(A)
        out[round(win,4)]+=p; fresh+=p*win
    return fresh, sorted(out.items())
res={}
for K,op,sym in [(3,(0,1,2,2,1),False),(4,(0,1,2,3,1),False),(5,(0,1,2,3,4),True),(6,(0,1,2,3,4),True),(7,(0,1,2,3,4),True)]:
    f,t=run(K,op,sym); res[K]={'fresh':round(f,4),'dist':[[w,round(p,6)] for w,p in t]}
    print(K,round(f,4),len(t),flush=True)
json.dump(res,open(os.path.join(HERE, 'tables.json'),'w'))
