import itertools, sys, time, collections
import numpy as np
import os; HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from k7 import A, fb_codes, K, N
def group_value(G, us, s):
    # G: (m,5) answers in group; us: unsolved slots after turn; s stones
    r=len(us); m=len(G)
    if r<=s: return m
    best=0
    for keep in itertools.combinations(us, r-s):
        enc=np.zeros(m,dtype=np.int64)
        for j in keep: enc=enc*K+G[:,j]
        best=max(best,np.bincount(enc).max())
    return best
def value(S, slots, s, topn=250):
    u=len(slots)
    cand=[]
    for g in itertools.product(range(K),repeat=u):
        c=fb_codes(g,S,slots); cand.append((len(np.unique(c)),g))
    cand.sort(reverse=True)
    bestv=0
    for k,g in cand[:topn]:
        c=fb_codes(g,S,slots)
        tot=0
        for code in np.unique(c):
            G=S[c==code]
            # decode unsolved slots
            x=int(code); d=[]
            for _ in range(u): d.append(x%3); x//=3
            d=d[::-1]
            if all(v==0 for v in d): tot+=len(G); continue
            us=[slots[i] for i in range(u) if d[i]!=0]
            tot+=group_value(G,us,s)
        bestv=max(bestv,tot)
    return bestv/len(S)
slots=tuple(range(N)); op=(0,1,2,3,4)
codes=fb_codes(op,A,slots)
classes=collections.defaultdict(list)
for code in np.unique(codes):
    x=int(code); d=[]
    for _ in range(N): d.append(x%3); x//=3
    d=d[::-1]
    classes[(d.count(0),d.count(1),d.count(2))].append(int(code))
tot={0:0,1:0,2:0}
for key in sorted(classes,key=lambda k:(-k[0],k[1])):
    rep=classes[key][0]; mult=len(classes[key]); S=A[codes==rep]
    x=rep; d=[]
    for _ in range(N): d.append(x%3); x//=3
    d=d[::-1]
    u=tuple(i for i in range(N) if d[i]!=0)
    vals=[]
    for s in (0,1,2):
        if not u: v=1.0
        else: v=value(S,u,s) if s>0 else None
        vals.append(v)
    if u:
        # no-stone exact from k
        best=max(len(np.unique(fb_codes(g,S,u))) for g in itertools.product(range(K),repeat=len(u)))
        vals[0]=best/len(S)
    for s in (0,1,2): tot[s]+=mult*len(S)*vals[s]
    print(key,'pat',mult,'cases',len(S),' '.join('%.3f'%v for v in vals),flush=True)
print('fresh', {s:tot[s]/len(A) for s in tot})
