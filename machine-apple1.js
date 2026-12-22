// 機種の登録簿と Apple I。
// ほかの機種を足すときは、同じ形の部品を MACHINES に登録する（app.js は変えなくてよい）：
//   id name clock cols rows ramTop boots roms help
//   create(host) → {mem, rd, wr, reset(), key(コード), paste(文字列), frame(t), idle(), term, cass, disk}
const MACHINES={};
{
// 40 桁 x 24 行の端末。大文字・数字・記号の 64 文字だけで、画面の書き換えはできず下から順に送る
class Apple1Term{
constructor(){this.cols=40;this.rows=24;this.clear()}
clear(){this.buf=Array.from({length:24},()=>Array(40).fill(' '));this.cx=this.cy=0;this.dirty=true}
nl(){this.cx=0;if(++this.cy>=24){this.buf.shift();this.buf.push(Array(40).fill(' '));this.cy=23}}
put(v){v&=127;this.dirty=true;if(v===13)return this.nl();if(v<32)return;if(v>=96)v-=32;this.buf[this.cy][this.cx]=String.fromCharCode(v);if(++this.cx>=40)this.nl()}
get cursor(){return'@'}}
MACHINES.apple1={
id:'apple1',name:'Apple I',clock:1022727,cols:40,rows:24,ramTop:0xc000,
// 電源を入れた後に自動で打つ文字
boots:[{id:'mon',name:'モニター',keys:''},{id:'basic',name:'BASIC',keys:'D400R\r49152\r\r'}],
basic:{cold:'D400R\r49152\r\r',txttab:0x401,ready:s=>s.get('MAIN')},
runCmd:a=>Asm6502.hex(a,4)+'R\r',
rom:{name:'モニター ROM',base:0xff00,size:256},
isRom:a=>a>=0xc100,
create(host){
const mem=new Uint8Array(65536),term=new Apple1Term(),cass=new Cassette(1022727),disk=new DiskController();
let protect=true,typed=[],pasted=[],kbd=0,flag=false,kcr=0,dcr=0,busy=0,lastPoll=-1e9,polls=0,idle=0;
const M={mem,term,cass,disk,slowScreen:false,
get idle(){return idle},set idle(v){idle=v},
get protect(){return protect},set protect(v){protect=v},
get queued(){return pasted.length+typed.length},
key(c){c=c>=97&&c<=122?c-32:c;if(c===8||c===127)c=95;if(c===3)pasted=[];typed.push(c)},
// 貼り付けた文字は、プログラムが入力待ちのときだけ 1 文字ずつ渡す
paste(s){for(const ch of s.replace(/\r\n?|\n/g,'\r')){let c=ch.charCodeAt(0);if(c>127||(c<32&&c!==13&&c!==27))continue;if(c>=97&&c<=122)c-=32;pasted.push(c)}},
flushKeys(){typed=[];pasted=[];flag=false},
reset(){flag=false;typed=[];pasted=[];kcr=dcr=0;busy=0},
frame(t){cass.tick(t)},
rd(a){
if(a<0xc000)return mem[a];
if(a<0xc200){// ACI：C000-C0FF は同じ ROM が見えるが、前半は出力の反転、後半は入力で A0 が変わる
if(a>=0xc100)return mem[a];
if(a<0xc080){cass.toggle(host.cycles());return mem[a+0x100]}
return mem[(cass.input(host.cycles())?a&~1:a)+0x100]}
if(a>=0xd000&&a<0xd100)switch(a&3){
case 0:flag=false;return kbd|0x80;
case 1:{const t=host.cycles();if(t-lastPoll<=40)polls++;else polls=0;lastPoll=t;
if(!flag){if(typed.length){kbd=typed.shift();flag=true}else if(pasted.length&&polls>=3){kbd=pasted.shift();flag=true}else if(polls>=3)idle++;else idle=0}
if(flag){idle=0;polls=0}return(flag?0x80:0)|(kcr&0x7f)}
case 2:return mem[0xd012]&0x7f|(host.cycles()<busy?0x80:0);
case 3:return dcr&0x7f}
if(a>=0xc7f0&&a<0xc7f4)return disk.rd(a&3);
return mem[a]},
wr(a,v){
if(a<0xc000){mem[a]=v;return}
if(a<0xc080){cass.toggle(host.cycles());return}
if(a>=0xd000&&a<0xd100){switch(a&3){case 1:kcr=v;break;case 2:if(dcr&4){mem[0xd012]=v;term.put(v);idle=0;busy=M.slowScreen?host.cycles()+17045:0}break;case 3:dcr=v}return}
if(a>=0xc7f0&&a<0xc7f4){disk.wr(a&3,v);return}
if(!protect&&a>=0xc200)mem[a]=v},
// ROM に組み込みソフトを置く。シンボル表を返す
loadRoms(){mem.fill(0xff,0xc100);const s=new Map(),used=new Set();for(const src of[MONITOR_SRC,BASIC_SRC]){const r=Asm6502.assemble(src);if(r.errors.length)throw new Error('ROM: '+r.errors[0].line+' '+r.errors[0].msg);for(const[a,b]of r.bytes)if(a>=0xc100){if(used.has(a))throw new Error('ROM が重なっています: '+a.toString(16));used.add(a);mem[a]=b}for(const[k,v]of r.sym)if(!s.has(k)||src===BASIC_SRC)s.set(k,v)}mem[0xc7f0]=mem[0xc7f1]=mem[0xc7f2]=mem[0xc7f3]=0;M.sym=s;return s}};
return M}};
}
