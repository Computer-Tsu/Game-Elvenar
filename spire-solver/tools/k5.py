import itertools, sys, time
import numpy as np
K=5;N=5
A=np.array(list(itertools.product(range(K),repeat=N)),dtype=np.int8)  # 16807x5
def fb_codes(g, ans, slots):
    # g: tuple options for slots (len u); ans: (M,5). returns int code per answer, 0=C,1=W,2=N base3
    u=len(slots)
    sub=ans[:,list(slots)]               # M,u
    solved=(sub==np.array(g,dtype=np.int8))  # M,u
    code=np.zeros(len(ans),dtype=np.int32)
    for i in range(u):
        # W if guess[i] in answers of unsolved-after-turn slots (j with ~solved[:,j])
        inrem=np.zeros(len(ans),dtype=bool)
        for j in range(u):
            inrem |= (~solved[:,j]) & (sub[:,j]==g[i])
        val=np.where(solved[:,i],0,np.where(inrem,1,2))
        code=code*3+val
    return code
def best_k(S, slots):
    u=len(slots)
    best=0;bg=None
    for g in itertools.product(range(K),repeat=u):
        c=fb_codes(g,S,slots)
        k=len(np.unique(c))
        if k>best: best=k;bg=g
    return best,bg
if __name__=="__main__":
    slots=tuple(range(N))
    op=(0,1,2,3,4)
    codes=fb_codes(op,A,slots)
    # representative pattern per count class
    import collections
    classes=collections.defaultdict(list)  # (C,W,N)->list of (code)
    for code in np.unique(codes):
        d=[]
        x=int(code)
        for _ in range(N): d.append(x%3); x//=3
        d=d[::-1]
        classes[(d.count(0),d.count(1),d.count(2))].append(int(code))
    total=0
    out=[]
    for key in sorted(classes, key=lambda k:(-k[0],k[1])):
        rep=classes[key][0]
        mult=len(classes[key])
        S=A[codes==rep]
        x=rep;d=[]
        for _ in range(N): d.append(x%3); x//=3
        d=d[::-1]
        u=tuple(i for i in range(N) if d[i]!=0)
        t=time.time()
        if len(u)==0: k=1;bg=()
        else: k,bg=best_k(S,u)
        win=k/len(S)
        out.append((key,mult,len(S),win))
        total+=mult*len(S)*win
        print(key,'patterns',mult,'cases',len(S),'win %.3f'%win,'t=%.0fs'%(time.time()-t),flush=True)
    print('fresh win chance',total/len(A))
