// CPU の検証。使い方: node test/cpu.test.mjs <Klaus2m5 の clone> <SingleStepTests/65x02 の 6502/v1（省略可）>
import fs from 'node:fs';import path from 'node:path';import '../cpu.js';
const [klaus,sst]=process.argv.slice(2);
if(klaus){const mem=new Uint8Array(fs.readFileSync(path.join(klaus,'bin_files/6502_functional_test.bin')));
const c=new CPU6502({rd:a=>mem[a],wr:(a,v)=>{mem[a]=v}});c.pc=0x400;let last=-1,t=Date.now();
while(c.pc!==last){last=c.pc;c.step()}
console.log('Klaus functional:',c.pc===0x3469?'PASS':'FAIL @'+c.pc.toString(16),c.cycles,'cycles',(c.cycles/(Date.now()-t)/1000).toFixed(0)+'MHz');if(c.pc!==0x3469)process.exitCode=1}
if(sst){let bad=0,n=0;const bads=[];for(const f of fs.readdirSync(sst).filter(f=>/^[0-9a-f]{2}\.json$/.test(f)).sort()){const o=parseInt(f,16);
const m=new Uint8Array(65536),c=new CPU6502({rd:a=>m[a],wr:(a,v)=>{m[a]=v}});let b=0,why='';
if(OPS6502[o].m==='KIL')continue;
for(const t of JSON.parse(fs.readFileSync(path.join(sst,f)))){const i=t.initial,e=t.final;for(const[a,v]of i.ram)m[a]=v;Object.assign(c,{pc:i.pc,s:i.s,a:i.a,x:i.x,y:i.y,p:i.p,cycles:0,jam:false});c.step();n++;
const ok=c.pc===e.pc&&c.s===e.s&&c.a===e.a&&c.x===e.x&&c.y===e.y&&(c.p&0xcf)===(e.p&0xcf)&&c.cycles===t.cycles.length&&e.ram.every(([a,v])=>m[a]===v);
if(!ok){b++;why=why||t.name+' p='+c.p.toString(16)+'/'+e.p.toString(16)+' a='+c.a+'/'+e.a+' cyc='+c.cycles+'/'+t.cycles.length+' pc='+c.pc+'/'+e.pc}}
if(b){bad++;bads.push(f+' '+OPS6502[o].m+(OPS6502[o].ill?'*':'')+' '+OPS6502[o].mode+' '+b+' '+why)}}
console.log('SingleStepTests:',n,'cases, failing opcodes:',bad);bads.forEach(x=>console.log(' ',x));if(bads.some(x=>!x.includes('*')))process.exitCode=1}
