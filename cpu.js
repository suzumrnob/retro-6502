// MOS 6502 (NMOS) CPU。機種に依存しない共通部品
// bus.rd(番地) / bus.wr(番地, 値) だけでメモリと I/O に触る。未定義命令も実装。
(function(G){
// 命令表：ニーモニック / アドレッシング / 基本サイクル数。先頭が * のものは未定義命令
const ROWS=`
BRK imp 7|ORA izx 6|*KIL imp 2|*SLO izx 8|*NOP zp 3|ORA zp 3|ASL zp 5|*SLO zp 5|PHP imp 3|ORA imm 2|ASL acc 2|*ANC imm 2|*NOP abs 4|ORA abs 4|ASL abs 6|*SLO abs 6
BPL rel 2|ORA izy 5|*KIL imp 2|*SLO izy 8|*NOP zpx 4|ORA zpx 4|ASL zpx 6|*SLO zpx 6|CLC imp 2|ORA aby 4|*NOP imp 2|*SLO aby 7|*NOP abx 4|ORA abx 4|ASL abx 7|*SLO abx 7
JSR abs 6|AND izx 6|*KIL imp 2|*RLA izx 8|BIT zp 3|AND zp 3|ROL zp 5|*RLA zp 5|PLP imp 4|AND imm 2|ROL acc 2|*ANC imm 2|BIT abs 4|AND abs 4|ROL abs 6|*RLA abs 6
BMI rel 2|AND izy 5|*KIL imp 2|*RLA izy 8|*NOP zpx 4|AND zpx 4|ROL zpx 6|*RLA zpx 6|SEC imp 2|AND aby 4|*NOP imp 2|*RLA aby 7|*NOP abx 4|AND abx 4|ROL abx 7|*RLA abx 7
RTI imp 6|EOR izx 6|*KIL imp 2|*SRE izx 8|*NOP zp 3|EOR zp 3|LSR zp 5|*SRE zp 5|PHA imp 3|EOR imm 2|LSR acc 2|*ALR imm 2|JMP abs 3|EOR abs 4|LSR abs 6|*SRE abs 6
BVC rel 2|EOR izy 5|*KIL imp 2|*SRE izy 8|*NOP zpx 4|EOR zpx 4|LSR zpx 6|*SRE zpx 6|CLI imp 2|EOR aby 4|*NOP imp 2|*SRE aby 7|*NOP abx 4|EOR abx 4|LSR abx 7|*SRE abx 7
RTS imp 6|ADC izx 6|*KIL imp 2|*RRA izx 8|*NOP zp 3|ADC zp 3|ROR zp 5|*RRA zp 5|PLA imp 4|ADC imm 2|ROR acc 2|*ARR imm 2|JMP ind 5|ADC abs 4|ROR abs 6|*RRA abs 6
BVS rel 2|ADC izy 5|*KIL imp 2|*RRA izy 8|*NOP zpx 4|ADC zpx 4|ROR zpx 6|*RRA zpx 6|SEI imp 2|ADC aby 4|*NOP imp 2|*RRA aby 7|*NOP abx 4|ADC abx 4|ROR abx 7|*RRA abx 7
*NOP imm 2|STA izx 6|*NOP imm 2|*SAX izx 6|STY zp 3|STA zp 3|STX zp 3|*SAX zp 3|DEY imp 2|*NOP imm 2|TXA imp 2|*ANE imm 2|STY abs 4|STA abs 4|STX abs 4|*SAX abs 4
BCC rel 2|STA izy 6|*KIL imp 2|*SHA izy 6|STY zpx 4|STA zpx 4|STX zpy 4|*SAX zpy 4|TYA imp 2|STA aby 5|TXS imp 2|*TAS aby 5|*SHY abx 5|STA abx 5|*SHX aby 5|*SHA aby 5
LDY imm 2|LDA izx 6|LDX imm 2|*LAX izx 6|LDY zp 3|LDA zp 3|LDX zp 3|*LAX zp 3|TAY imp 2|LDA imm 2|TAX imp 2|*LXA imm 2|LDY abs 4|LDA abs 4|LDX abs 4|*LAX abs 4
BCS rel 2|LDA izy 5|*KIL imp 2|*LAX izy 5|LDY zpx 4|LDA zpx 4|LDX zpy 4|*LAX zpy 4|CLV imp 2|LDA aby 4|TSX imp 2|*LAS aby 4|LDY abx 4|LDA abx 4|LDX aby 4|*LAX aby 4
CPY imm 2|CMP izx 6|*NOP imm 2|*DCP izx 8|CPY zp 3|CMP zp 3|DEC zp 5|*DCP zp 5|INY imp 2|CMP imm 2|DEX imp 2|*SBX imm 2|CPY abs 4|CMP abs 4|DEC abs 6|*DCP abs 6
BNE rel 2|CMP izy 5|*KIL imp 2|*DCP izy 8|*NOP zpx 4|CMP zpx 4|DEC zpx 6|*DCP zpx 6|CLD imp 2|CMP aby 4|*NOP imp 2|*DCP aby 7|*NOP abx 4|CMP abx 4|DEC abx 7|*DCP abx 7
CPX imm 2|SBC izx 6|*NOP imm 2|*ISC izx 8|CPX zp 3|SBC zp 3|INC zp 5|*ISC zp 5|INX imp 2|SBC imm 2|NOP imp 2|*SBC imm 2|CPX abs 4|SBC abs 4|INC abs 6|*ISC abs 6
BEQ rel 2|SBC izy 5|*KIL imp 2|*ISC izy 8|*NOP zpx 4|SBC zpx 4|INC zpx 6|*ISC zpx 6|SED imp 2|SBC aby 4|*NOP imp 2|*ISC aby 7|*NOP abx 4|SBC abx 4|INC abx 7|*ISC abx 7`;
const OPS=ROWS.trim().split(/[|\n]/).map(s=>{const[m,mode,cy]=s.split(' ');return{m:m.replace('*',''),ill:m[0]==='*',mode,cy:+cy}});
const MLEN={imp:1,acc:1,imm:2,zp:2,zpx:2,zpy:2,rel:2,izx:2,izy:2,abs:3,abx:3,aby:3,ind:3};
const READS=new Set('ORA AND EOR ADC SBC LDA LDX LDY CMP CPX CPY BIT NOP LAX LAS'.split(' '));
const RMWS=new Set('ASL LSR ROL ROR INC DEC SLO RLA SRE RRA DCP ISC'.split(' '));
// 番地の計算。c.x2 はページをまたいだときの追加サイクル
const AM={
imm:c=>{const a=c.pc;c.pc=(a+1)&0xffff;return a},
zp:c=>c.f(),zpx:c=>(c.f()+c.x)&255,zpy:c=>(c.f()+c.y)&255,
abs:c=>c.f()|c.f()<<8,
abx:c=>{const b=c.f()|c.f()<<8,a=(b+c.x)&0xffff;c.pg=((a^b)&0xff00)?1:0;return a},
aby:c=>{const b=c.f()|c.f()<<8,a=(b+c.y)&0xffff;c.pg=((a^b)&0xff00)?1:0;return a},
izx:c=>{const z=(c.f()+c.x)&255;return c.rd(z)|c.rd((z+1)&255)<<8},
izy:c=>{const z=c.f(),b=c.rd(z)|c.rd((z+1)&255)<<8,a=(b+c.y)&0xffff;c.pg=((a^b)&0xff00)?1:0;return a},
ind:c=>{const p=c.f()|c.f()<<8;return c.rd(p)|c.rd((p&0xff00)|((p+1)&255))<<8}};
const nz=(c,v)=>{c.n=v>>7;c.z=v===0?1:0;return v};
const cmp=(c,r,v)=>{const t=r-v;c.c=t>=0?1:0;nz(c,t&255)};
function adc(c,v){const t=c.a+v+c.c;
if(!c.d){c.v=(~(c.a^v)&(c.a^t)&0x80)?1:0;c.c=t>255?1:0;c.a=nz(c,t&255);return}
let lo=(c.a&15)+(v&15)+c.c;c.z=(t&255)===0?1:0;if(lo>9)lo=((lo+6)&15)+16;let s=(c.a&0xf0)+(v&0xf0)+lo;
c.n=s>>7&1;c.v=(~(c.a^v)&(c.a^s)&0x80)?1:0;if(s>=0xa0)s+=0x60;c.c=s>=0x100?1:0;c.a=s&255}
function sbc(c,v){const b=1-c.c,t=c.a-v-b;const a=c.a;c.v=((a^v)&(a^t)&0x80)?1:0;c.c=t>=0?1:0;nz(c,t&255);
if(!c.d){c.a=t&255;return}
let lo=(a&15)-(v&15)-b;if(lo<0)lo=((lo-6)&15)-16;let s=(a&0xf0)-(v&0xf0)+lo;if(s<0)s-=0x60;c.a=s&255}
const asl=(c,v)=>{c.c=v>>7;return nz(c,v<<1&255)},lsr=(c,v)=>{c.c=v&1;return nz(c,v>>1)};
const rol=(c,v)=>{const t=v<<1|c.c;c.c=v>>7;return nz(c,t&255)},ror=(c,v)=>{const t=v>>1|c.c<<7;c.c=v&1;return nz(c,t)};
// 値を読む命令
const RD={ORA:(c,v)=>{c.a=nz(c,c.a|v)},AND:(c,v)=>{c.a=nz(c,c.a&v)},EOR:(c,v)=>{c.a=nz(c,c.a^v)},ADC:adc,SBC:sbc,
LDA:(c,v)=>{c.a=nz(c,v)},LDX:(c,v)=>{c.x=nz(c,v)},LDY:(c,v)=>{c.y=nz(c,v)},LAX:(c,v)=>{c.a=c.x=nz(c,v)},
CMP:(c,v)=>cmp(c,c.a,v),CPX:(c,v)=>cmp(c,c.x,v),CPY:(c,v)=>cmp(c,c.y,v),
BIT:(c,v)=>{c.n=v>>7;c.v=v>>6&1;c.z=(c.a&v)?0:1},NOP:()=>{},
ANC:(c,v)=>{c.a=nz(c,c.a&v);c.c=c.n},ALR:(c,v)=>{c.a=lsr(c,c.a&v)},
ARR:(c,v)=>{const t=c.a&v;let r=t>>1|c.c<<7;nz(c,r);c.v=(r^t)>>6&1;
if(c.d){if((t&15)+(t&1)>5)r=(r&0xf0)|((r+6)&15);c.c=(t+(t&16))>=0x60?1:0;if(c.c)r=(r+0x60)&255}else c.c=r>>6&1;c.a=r},
SBX:(c,v)=>{const t=(c.a&c.x)-v;c.c=t>=0?1:0;c.x=nz(c,t&255)},ANE:(c,v)=>{c.a=nz(c,(c.a|0xee)&c.x&v)},LXA:(c,v)=>{c.a=c.x=nz(c,(c.a|0xee)&v)},
LAS:(c,v)=>{c.a=c.x=c.s=nz(c,v&c.s)}};
// 読んで書き戻す命令
const RMW={ASL:asl,LSR:lsr,ROL:rol,ROR:ror,INC:(c,v)=>nz(c,(v+1)&255),DEC:(c,v)=>nz(c,(v-1)&255),
SLO:(c,v)=>{v=asl(c,v);c.a=nz(c,c.a|v);return v},RLA:(c,v)=>{v=rol(c,v);c.a=nz(c,c.a&v);return v},
SRE:(c,v)=>{v=lsr(c,v);c.a=nz(c,c.a^v);return v},RRA:(c,v)=>{v=ror(c,v);adc(c,v);return v},
DCP:(c,v)=>{v=(v-1)&255;cmp(c,c.a,v);return v},ISC:(c,v)=>{v=(v+1)&255;sbc(c,v);return v}};
const ST={STA:c=>c.a,STX:c=>c.x,STY:c=>c.y,SAX:c=>c.a&c.x};
// 上位バイト+1 と AND して書く未定義命令
const SH={SHA:c=>c.a&c.x,SHX:c=>c.x,SHY:c=>c.y,TAS:c=>c.s=c.a&c.x};
const BR={BPL:c=>!c.n,BMI:c=>c.n,BVC:c=>!c.v,BVS:c=>c.v,BCC:c=>!c.c,BCS:c=>c.c,BNE:c=>!c.z,BEQ:c=>c.z};
const IMP={CLC:c=>{c.c=0},SEC:c=>{c.c=1},CLI:c=>{c.i=0},SEI:c=>{c.i=1},CLV:c=>{c.v=0},CLD:c=>{c.d=0},SED:c=>{c.d=1},NOP:()=>{},
TAX:c=>{c.x=nz(c,c.a)},TXA:c=>{c.a=nz(c,c.x)},TAY:c=>{c.y=nz(c,c.a)},TYA:c=>{c.a=nz(c,c.y)},TSX:c=>{c.x=nz(c,c.s)},TXS:c=>{c.s=c.x},
INX:c=>{c.x=nz(c,(c.x+1)&255)},DEX:c=>{c.x=nz(c,(c.x-1)&255)},INY:c=>{c.y=nz(c,(c.y+1)&255)},DEY:c=>{c.y=nz(c,(c.y-1)&255)},
PHA:c=>c.push(c.a),PLA:c=>{c.a=nz(c,c.pull())},PHP:c=>c.push(c.p|0x10),PLP:c=>{c.p=c.pull()},
RTS:c=>{const l=c.pull();c.pc=((l|c.pull()<<8)+1)&0xffff},RTI:c=>{c.p=c.pull();const l=c.pull();c.pc=l|c.pull()<<8},
BRK:c=>{c.pc=(c.pc+1)&0xffff;c.intr(0xfffe,0x10)},KIL:c=>{c.pc=(c.pc-1)&0xffff;c.jam=true}};
const EX=OPS.map(o=>{const am=AM[o.mode],m=o.m,cy=o.cy;
if(o.mode==='rel'){const t=BR[m];return c=>{const d=c.f();c.cycles+=2;if(t(c)){const p=c.pc,n=(p+(d<128?d:d-256))&0xffff;c.cycles+=((p^n)&0xff00)?2:1;c.pc=n}}}
if(m==='JMP')return c=>{c.pc=am(c);c.cycles+=cy};
if(m==='JSR')return c=>{const l=c.f();const r=c.pc;c.push(r>>8&255);c.push(r&255);c.pc=l|c.rd(r)<<8;c.cycles+=cy};
if(o.mode==='imp'){const f=IMP[m];return c=>{c.cycles+=cy;f(c)}}
if(o.mode==='acc'){const f=RMW[m];return c=>{c.a=f(c,c.a);c.cycles+=cy}}
if(ST[m]){const f=ST[m];return c=>{const a=am(c);c.wr(a,f(c));c.cycles+=cy}}
if(SH[m]){const f=SH[m],ix=o.mode==='abx'?'x':'y';return c=>{let a=am(c);const b=(a-c[ix])&0xffff;const v=f(c)&((b>>8)+1)&255;if(c.pg)a=(a&255)|v<<8;c.wr(a,v);c.cycles+=cy}}
if(RMWS.has(m)){const f=RMW[m];return c=>{const a=am(c);c.wr(a,f(c,c.rd(a)));c.cycles+=cy}}
const f=RD[m],pen=READS.has(m)&&/^(abx|aby|izy)$/.test(o.mode);
return pen?c=>{const a=am(c);f(c,c.rd(a));c.cycles+=cy+c.pg}:c=>{f(c,c.rd(am(c)));c.cycles+=cy}});
class CPU6502{
constructor(bus){this.bus=bus;this.a=this.x=this.y=0;this.s=0xfd;this.pc=0;this.n=this.v=this.d=this.z=this.c=0;this.i=1;this.cycles=0;this.pg=0;this.jam=false;this.irq=false;this.nmiReq=false}
get p(){return this.n<<7|this.v<<6|0x20|this.d<<3|this.i<<2|this.z<<1|this.c}
set p(v){this.n=v>>7&1;this.v=v>>6&1;this.d=v>>3&1;this.i=v>>2&1;this.z=v>>1&1;this.c=v&1}
rd(a){return this.bus.rd(a)}
wr(a,v){this.bus.wr(a,v)}
f(){const v=this.bus.rd(this.pc);this.pc=(this.pc+1)&0xffff;return v}
push(v){this.bus.wr(0x100|this.s,v);this.s=(this.s-1)&255}
pull(){this.s=(this.s+1)&255;return this.bus.rd(0x100|this.s)}
intr(vec,b){this.push(this.pc>>8);this.push(this.pc&255);this.push(this.p|b);this.i=1;this.pc=this.rd(vec)|this.rd(vec+1)<<8}
reset(){this.jam=false;this.nmiReq=false;this.s=(this.s-3)&255;this.i=1;this.d=0;this.pc=this.rd(0xfffc)|this.rd(0xfffd)<<8;this.cycles+=7}
nmi(){this.nmiReq=true}
step(){
if(this.jam){this.cycles+=2;return}
if(this.nmiReq){this.nmiReq=false;this.intr(0xfffa,0);this.cycles+=7;return}
if(this.irq&&!this.i){this.intr(0xfffe,0);this.cycles+=7;return}
const op=this.bus.rd(this.pc);this.pc=(this.pc+1)&0xffff;EX[op](this)}}
G.CPU6502=CPU6502;G.OPS6502=OPS;G.MLEN6502=MLEN;
})(typeof window!=='undefined'?window:globalThis);
