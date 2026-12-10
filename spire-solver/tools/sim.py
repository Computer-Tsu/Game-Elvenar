import itertools, random, sys
import os; HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'solver'))
from spire_solver import feedback, partition, best_guess
K=5;N=5
# 0 gold,1 tools,2 planks,3 scrolls,4 crystals
cost=[100,20,3,10,1]
SC=3;PL=2;GO=0;TO=1
allS=list(itertools.product(range(K),repeat=N))
cache={}
def bg(S,slots):
    key=(tuple(S),slots)
    if key not in cache: cache[key]=best_guess(S,slots,K,cost)
    return cache[key]
def play(rng):
    use=[0]*K; games=0; restarts=0
    while True:
        ans=rng.choice(allS); games+=1
        g=(0,1,2,3,4)
        slots=tuple(range(N))
        for x in g: use[x]+=1
        fb=feedback(g,ans,slots)
        S=[a for a in allS if feedback(g,a,slots)==fb]
        u=tuple(s for s,x in zip(slots,fb) if x!='C')
        if not u: return use,True,restarts
        k,g2=bg(S,u)
        if k/len(S)<0.831 and True:
            restarts+=1; continue
        # turn 2
        for x in g2: use[x]+=1
        fb2=feedback(g2,ans,u)
        S2=[a for a in S if feedback(g2,a,u)==fb2]
        u2=tuple(s for s,x in zip(u,fb2) if x!='C')
        if not u2: return use,True,restarts
        # turn 3: pick cheapest candidate
        cand=min(S2,key=lambda a:sum(cost[a[s]] for s in u2))
        g3=tuple(cand[s] for s in u2)
        for x in g3: use[x]+=1
        win=all(ans[s]==cand[s] for s in u2)
        return use,win,restarts
rng=random.Random(1)
n=int(sys.argv[1])
tot=[0]*K;wins=0;rs=0;scr=[]
for i in range(n):
    use,win,r=play(rng)
    for x in range(K): tot[x]+=use[x]
    wins+=win;rs+=r;scr.append(use[SC])
    pass
scr.sort()
print('games',n,'wins',wins/n,'restarts per game',rs/n)
print('avg placements gold,tools,planks,scrolls,crystals',[round(t/n,2) for t in tot])
print('scroll placements: median',scr[n//2],'90th',scr[int(n*.9)],'max',scr[-1])
