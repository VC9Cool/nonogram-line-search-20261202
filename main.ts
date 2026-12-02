import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
// SPDX-License-Identifier: MIT
// Copyright 2026 rolllol-rick

// The same weighted line automaton also performs exact constraint propagation.
// Giving each unfixed cell weight 1/2 keeps every feasible path representable
// exactly for the puzzle's maximum 70 cells.
let extra = 1;
function solve(text) {
  const [[width,height],...clues]=text.trim().split('\n').map(l=>l.match(/\d+/g).map(Number));
  const area=width*height, blank=new Uint8Array(area);
  const lines=clues.map((runs,k)=>{
    const cells=Array.from({length:k<height?width:height},(_,i)=>k<height?k*width+i:i*width+k-height);
    const states=[0];
    for(const run of runs.filter(Boolean)){
      for(let x=0;x<run;x++)states.push(1);
      states.push(0);
    }
    return [cells,states,new Float64Array((cells.length+1)*states.length)];
  });
  // A black state is entered only from its predecessor. A white state
  // also accepts its own loop; the white state between two runs is mandatory.
  function visit(k,board,queue,messages) {
    const [cells,states,f]=lines[k],side=+(k>=height),n=states.length;
    const probs=cells.map(i=>board[i]?board[i]-1:queue?.5:messages[1-side][i]);
    f[0]=1;
    let off=0;
    for(const p of probs){
      for(let j=0;j<n;j++){
        const prior=j?f[off+j-1]:0;
        f[off+n+j]=states[j]?prior*p:(prior+f[off+j])*(1-p);
      }
      off+=n;
    }
    if(queue&&!f[off+n-1]&&!(n>1&&f[off+n-2]))return false;
    let back=new Float64Array(n),next=new Float64Array(n);back.fill(1,-2);
    for(let x=cells.length-1;x>=0;x--){
      off-=n;const i=cells[x],p=probs[x],m=[0,0];
      let tail=0;
      for(let j=n-1;j>=0;j--){
        const t=states[j],v=back[j];
        m[t]+=((j?f[off+j-1]:0)+(t?0:f[off+j]))*v;
        const w=v*(t?p:1-p);
        next[j]=tail+(t?0:w);tail=w;
      }
      [back,next]=[next,back];
      if(queue){if(!board[i]&&(!m[0]||!m[1])){
        board[i]=m[0]?1:2;queue.add(side?Math.floor(i/width):height+i%width);
      }}else{const out=messages[side],target=Math.min(.9995,Math.max(.0005,m[1]/(m[1]+m[0])||0));
      out[i]=.3*out[i]+.7*target;}
    }
    return true;
  }
  const fresh=()=>[0,0].map(()=>new Float64Array(area).fill(.5));
  function guide(board,passes,messages){
    for(let t=0;t<passes;t++)for(let k=0;k<lines.length;k++)visit(k,board,null,messages);
    const bias=messages[0].map((r,i)=>{const c=messages[1][i],p=r*c;return p/(p+(1-r)*(1-c));});
    return [bias,[...board.keys()].sort((a,b)=>Math.abs(bias[b]-.5)-Math.abs(bias[a]-.5))];
  }
  let scans,adaptive,updates;
  function search(board,queue,depth,bias,order){
    for(const k of queue){
      queue.delete(k);
      if(++scans>(adaptive?12000:5200)||!visit(k,board,queue))return;
    }
    if(!board.includes(0))return board;
    if(adaptive&&depth%64===0&&updates++<26)[bias,order]=guide(board,depth?14:22,fresh());
    const i=order.find(i=>!board[i]),first=bias[i]>.5?2:1;
    for(const value of [first,3-first]){
      const child=board.slice();child[i]=value;
      const answer=search(child,new Set([Math.floor(i/width),height+i%width]),depth+1,bias,order);
      if(answer)return answer;
    }
  }
  const messages=fresh();let grid;
  for(const passes of [18,27,70,120,0]){
    if(!passes&&extra--<=0)break;
    scans=updates=0;adaptive=!passes;
    const args=passes?guide(blank,passes,messages):[];
    grid=search(blank.slice(),new Set(lines.keys()),0,...args);
    if(grid)break;
  }
  grid||=blank;
  return Array.from({length:height},(_,y)=>Array.from(grid.subarray(y*width,(y+1)*width),x=>x===2?'#':'.').join('')).join('\n');
}
const input='/input',output='/output';
for(const id of readdirSync(input).sort()){
  const dir=output+'/'+id;mkdirSync(dir,{recursive:true});
  writeFileSync(dir+'/solution.txt',solve(String(readFileSync(input+'/'+id+'/puzzle.txt'))));
}
