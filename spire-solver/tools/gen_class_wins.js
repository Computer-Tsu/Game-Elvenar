const S=require(require('path').join(__dirname,'..','web','engine.js'));
const K=+process.argv[2];
(async()=>{
  const w=Array(K).fill(1);
  const o=S.opener(K,w).guess; const all=S.allAnswers(K);
  const groups={};
  for(let i=0;i<5;i++){} 
  // bucket answers by feedback pattern
  const byPat={};
  for(const a of all){
    const fb=S.feedbackLetters(o,a,[0,1,2,3,4]).join('');
    (byPat[fb]=byPat[fb]||[]).push(a);
  }
  const out=[]; const t0=Date.now();
  for(const [pat,ans] of Object.entries(byPat)){
    const turns=[{guess:o,fb:pat.split('')}];
    const S2=S.filterAnswers(K,turns,all);
    const U=S.unsolvedBefore(turns,1);
    let win=1;
    if(U.length){ const r=await S.bestGuess(S2,U,K,w); win=r.win; }
    out.push({pat,n:S2.length,win,p:S2.length/all.length});
  }
  console.error('K',K,'patterns',out.length,'ms',Date.now()-t0);
  require('fs').mkdirSync('./out',{recursive:true}),require('fs').writeFileSync('./out/classes'+K+'.json',JSON.stringify({opener:o,out}));
})();
