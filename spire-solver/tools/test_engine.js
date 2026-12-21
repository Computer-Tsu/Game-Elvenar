const S=require(require('path').join(__dirname,'..','web','engine.js'));
function T(guess,fbStr){return {guess, fb:fbStr.split('')};}
async function run(name,K,turns,w,expect){
  const all=S.allAnswers(K);
  const sol=S.filterAnswers(K,turns,all);
  const U=S.unsolvedBefore(turns,turns.length);
  let r=null;
  if(turns.length<3) r=await S.bestGuess(sol,U,K,w);
  console.log(name,'answers',sol.length,'expect',expect.n, r?('best k '+r.k+' win '+r.win.toFixed(4)+' guess '+r.guess.join('')+' expect k '+expect.k):'', S.candidates(sol,U,w).length);
}
(async()=>{
 // 5 options: coins,tools,gems,scrolls,dust opener 01234 = CNWWW  -> 23 answers, 19
 await run('L8 1/4',5,[T([0,1,2,3,4],'CNWWW')],[100,10,1,1.5,1],{n:23,k:19});
 // 4 options opener A B C D C  = WWWNW -> 32, 32
 await run('4opt',4,[T([0,1,2,3,2],'WWWNW')],[100,3,1,1],{n:32,k:32});
 // 6 options opener 1 2 3 4 5 = WWNNN -> 77, 55
 await run('6opt',6,[T([1,2,3,4,5],'WWNNN')],[100,10,1,1.5,1,1],{n:77,k:55});
 // 5 options 3/4 level 8: coins,tools,planks,scrolls,gems WWNCW then guess gems,scrolls,gems,scrolls,tools=43431 WWWCW -> 3 answers
 await run('L9 3/4 t3',5,[T([0,1,2,3,4],'WWNCW'),T([4,3,4,3,1],'WWWCW')],[100,10,1,1.5,1],{n:3,k:0});
 // 7 options distribution check: fresh opener 0 1 2 3 4: pattern 0C 3W 2N sample WWWNN count 326
 const all7=S.allAnswers(7);
 const sol7=S.filterAnswers(7,[T([0,1,2,3,4],'WWWNN')],all7);
 console.log('7opt WWWNN answers',sol7.length,'expect 326');
 const t0=Date.now();
 const r7=await S.bestGuess(sol7,[0,1,2,3,4],7,[100,10,1,1,1,1,1]);
 console.log('best k',r7.k,'win',r7.win.toFixed(4),'expect .239 ; ms',Date.now()-t0);
 console.log('opener 7',JSON.stringify(S.opener(7,[100,10,1,1,1,1,1])),'opener 4',JSON.stringify(S.opener(4,[3,3,1,1])));
 console.log(JSON.stringify(S.keeperStats(7,0.55)),JSON.stringify(S.keeperStats(6,0.7)));
})();
