// ブラウザなしで動かすための土台
import fs from 'node:fs';import vm from 'node:vm';import zlib from 'node:zlib';
const dir=new URL('..',import.meta.url);globalThis.window=globalThis;
export function load(files){for(const f of files)vm.runInThisContext(fs.readFileSync(new URL(f,dir),'utf8'),{filename:f})}
export const get=n=>vm.runInThisContext(n);
let loaded=false;
export function boot(id='apple1'){if(!loaded){load(['cpu.js','asm.js','devices.js','firmware.js','machines.js','samples.js','samples-more.js','basictool.js','machine-'+id+'.js']);load(get('MACHINES')[id].files);loaded=true}
let cpu;const D=get('MACHINES')[id],M=D.create({cycles:()=>cpu.cycles});cpu=new CPU6502(M);M.cpu=cpu;M.loadRoms();M.reset();cpu.reset();
M.step=()=>{cpu.step();if(cpu.cycles>=M.next)M.event()};
if(M.term){let out='';const p=M.term.put.bind(M.term);M.term.put=v=>{out+=(v&127)===13?'\n':String.fromCharCode(v&127);p(v)};M.take=()=>{const s=out;out='';return s}}
// 入力待ちで静かになるまで走らせる
M.run=(max=4e8)=>{const c0=cpu.cycles;M.idle=0;while(cpu.cycles-c0<max){for(let i=0;i<2000;i++)M.step();M.frame(cpu.cycles);if(M.term?M.idle>3000&&!M.queued:M.ready())return true}return false};
M.type=(s,max)=>{M.paste(s);const ok=M.run(max);return(M.take?M.take():M.text())+(ok?'':'\n<<時間切れ PC='+cpu.pc.toString(16)+'>>')};
M.png=(f)=>{const{w,h}=D.screen,px=new Uint32Array(w*h);M.draw(px);const raw=Buffer.alloc((w*3+1)*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=px[y*w+x],o=y*(w*3+1)+1+x*3;raw[o]=v&255;raw[o+1]=v>>8&255;raw[o+2]=v>>16&255}
const crc=b=>{let c=~0;for(const x of b){c^=x;for(let k=0;k<8;k++)c=c>>>1^(c&1?0xedb88320:0)}return~c>>>0},ch=(t,d)=>{const b=Buffer.concat([Buffer.from(t),d]),o=Buffer.alloc(8+b.length);o.writeUInt32BE(d.length);b.copy(o,4);o.writeUInt32BE(crc(b),4+b.length);return o};
const hd=Buffer.alloc(13);hd.writeUInt32BE(w);hd.writeUInt32BE(h,4);hd[8]=8;hd[9]=2;fs.writeFileSync(f,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),ch('IHDR',hd),ch('IDAT',zlib.deflateSync(raw)),ch('IEND',Buffer.alloc(0))]))};
return M}
