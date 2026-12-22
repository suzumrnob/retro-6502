// ブラウザなしで Apple I を動かすための土台
import fs from 'node:fs';import vm from 'node:vm';
const dir=new URL('..',import.meta.url);globalThis.window=globalThis;
export function load(files=['cpu.js','asm.js','devices.js','firmware.js','machines.js','basic-apple1.js','samples.js','machine-apple1.js']){for(const f of files)vm.runInThisContext(fs.readFileSync(new URL(f,dir),'utf8'),{filename:f})}
export const get=n=>vm.runInThisContext(n);
export function boot(id='apple1'){let cpu;const M=get('MACHINES')[id].create({cycles:()=>cpu.cycles});cpu=new CPU6502(M);M.loadRoms();cpu.reset();M.cpu=cpu;let out='';const p=M.term.put.bind(M.term);M.term.put=v=>{out+=(v&127)===13?'\n':String.fromCharCode(v&127);p(v)};
M.take=()=>{const s=out;out='';return s};
// 入力待ちで静かになるまで走らせる
M.run=(max=4e8)=>{const c0=cpu.cycles;M.idle=0;while(cpu.cycles-c0<max){for(let i=0;i<2000;i++)cpu.step();M.frame(cpu.cycles);if(M.idle>3000&&!M.queued)return true}return false};
M.type=(s,max)=>{M.paste(s);const ok=M.run(max);return M.take()+(ok?'':'\n<<時間切れ PC='+cpu.pc.toString(16)+'>>')};return M}
