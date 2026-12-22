// 機種に依存しない周辺装置：カセットと仮想ディスク
(function(G){
// ===== カセット =====
// テープの中身は「信号が反転するまでの長さ（CPU サイクル）」の並び
class Cassette{
constructor(clock){this.clock=clock;this.data=new Uint16Array(0);this.pos=0;this.rec=null;this.lastOut=-1;this.playing=false;this.level=0;this.segT=0;this.lastRd=-1e12;this.onchange=()=>{};this.rev=0}
get length(){return this.data.length}
// 出力の反転（録音）
toggle(t){const d=t-this.lastOut;
if(this.rec&&d<this.clock*.3)this.rec.push(Math.min(65535,d));else{this.flush();this.rec=[]}
this.lastOut=t;this.playing=false}
// 一定時間 反転がなければ録音を終えてテープに足す
tick(t){if(this.rec&&t-this.lastOut>this.clock*.3)this.flush();if(this.playing&&t-this.lastRd>this.clock*.5)this.playing=false}
flush(){const r=this.rec;this.rec=null;if(!r||r.length<200)return;
const gap=this.data.length?[65535,65535,65535,65535,65535]:[];// 記録の間の無音
const n=new Uint16Array(this.data.length+gap.length+r.length);n.set(this.data);n.set(gap,this.data.length);n.set(r,this.data.length+gap.length);
this.data=n;this.pos=n.length;this.rev++;this.onchange()}
// 入力を見る（再生）。見始めると自動で再生し、見なくなると止まる
input(t){if(this.rec)this.flush();
if(!this.playing||t-this.lastRd>this.clock*.5){if(this.pos>=this.data.length)this.pos=0;this.playing=this.data.length>0;this.segT=t}
this.lastRd=t;
while(this.playing&&t-this.segT>=this.data[this.pos]){this.segT+=this.data[this.pos];this.level^=1;if(++this.pos>=this.data.length){this.playing=false;this.ended=true;this.segT=Infinity}}
if(!this.playing&&this.data.length){this.playing=true;this.segT=Infinity;this.endT=t}
// 終わりまで来ても読み続けているなら、2 秒後に先頭から
if(this.segT===Infinity&&this.playing&&t-this.endT>this.clock*2){this.pos=0;this.segT=t}
return this.level}
set(d){this.data=d;this.pos=0;this.playing=false;this.rec=null;this.rev++;this.onchange()}
rewind(){this.pos=0;this.playing=false}
seconds(n){let s=0;for(let i=0;i<n;i++)s+=this.data[i];return s/this.clock}
// 録音と再生の状態
state(t){return this.rec&&t-this.lastOut<this.clock*.3&&this.rec.length>50?'録音中':t-this.lastRd<this.clock*.5?(this.data.length?(this.pos<this.data.length?'再生中':'テープの終わり'):'テープが空です'):'停止'}
toWav(rate=44100){let tot=0;for(const d of this.data)tot+=d;const n=Math.ceil((tot/this.clock+.2)*rate),b=new Uint8Array(44+n),v=new DataView(b.buffer);
const w=(o,s)=>{for(let i=0;i<s.length;i++)b[o+i]=s.charCodeAt(i)};w(0,'RIFF');v.setUint32(4,36+n,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate,true);v.setUint16(32,1,true);v.setUint16(34,8,true);w(36,'data');v.setUint32(40,n,true);
let i=0,t=0,l=0;for(const d of this.data){t+=d;const e=Math.min(n,Math.round(t/this.clock*rate));b.fill(l?208:48,44+i,44+e);i=e;l^=1}b.fill(128,44+i);return b}
// 音の波形（-1～1）から。小さな揺れは無視する
static fromSamples(s,rate,clock){let pk=0;for(const x of s)pk=Math.max(pk,Math.abs(x));if(pk<.02)return new Uint16Array(0);const th=pk*.15,out=[];let l=0,last=-1;
for(let i=1;i<s.length;i++){const x=s[i];const nl=x>th?1:x<-th?-1:0;if(nl&&nl!==l){const f=i-1+Math.min(1,Math.max(0,(nl*th-s[i-1])/((x-s[i-1])||1)));if(last>=0){let d=Math.round((f-last)*clock/rate);while(d>65535){out.push(65535,65535);d-=131070}if(d>0)out.push(d)}last=f;l=nl}}
return Uint16Array.from(out)}}
// ===== 仮想ディスク =====
// 1 セクタ 256 バイト。0:見出し  次に FAT（2 バイト/セクタ）  次に一覧（32 バイト/ファイル）  残りがデータ
const SEC=256,DE=32;
class Volume{
constructor(img){this.img=img;this.dv=new DataView(img.buffer,img.byteOffset,img.length);this.n=img.length/SEC}
static size(sectors){return new Uint8Array(sectors*SEC)}
get ok(){return String.fromCharCode(...this.img.subarray(0,6))==='R65FS1'&&this.dv.getUint16(8,true)===(this.n&0xffff)}
format(dirSec){const n=this.n,fs=Math.ceil(n*2/SEC);this.img.fill(0);[...'R65FS1'].forEach((c,i)=>this.img[i]=c.charCodeAt(0));
[n&0xffff,1,fs,1+fs,dirSec,1+fs+dirSec].forEach((v,i)=>this.dv.setUint16(8+i*2,v,true));for(let i=0;i<1+fs+dirSec;i++)this.fat(i,0xffff)}
h(i){return this.dv.getUint16(8+i*2,true)}
fat(i,v){const o=this.h(1)*SEC+i*2;if(v===undefined)return this.dv.getUint16(o,true);this.dv.setUint16(o,v,true)}
free(){let c=0;for(let i=this.h(5);i<this.n;i++)if(!this.fat(i))c++;return c*SEC}
*slots(){const b=this.h(3)*SEC,n=this.h(4)*SEC/DE;for(let i=0;i<n;i++)yield b+i*DE}
ent(o){const d=this.dv;return{o,type:String.fromCharCode(this.img[o]),name:String.fromCharCode(...this.img.subarray(o+1,o+17)).trimEnd(),addr:d.getUint16(o+17,true),len:d.getUint16(o+19,true)|this.img[o+21]<<16,first:d.getUint16(o+22,true),time:d.getUint32(o+24,true)*1000}}
list(){const r=[];for(const o of this.slots())if(this.img[o])r.push(this.ent(o));return r.sort((a,b)=>a.name<b.name?-1:1)}
find(name){for(const o of this.slots())if(this.img[o]){const e=this.ent(o);if(e.name===name)return e}return null}
read(name){const e=this.find(name);if(!e)return null;const b=new Uint8Array(e.len);let s=e.first;for(let p=0;p<e.len&&s&&s<this.n;p+=SEC){b.set(this.img.subarray(s*SEC,s*SEC+Math.min(SEC,e.len-p)),p);s=this.fat(s)}return{...e,data:b}}
del(name){const e=this.find(name);if(!e)return false;let s=e.first;while(s&&s<this.n&&s!==0xffff){const x=this.fat(s);this.fat(s,0);s=x}this.img[e.o]=0;return true}
// 0=成功、それ以外は ERR の番号。書けないと分かったら元のファイルは消さない
write(name,type,addr,data){const old=this.find(name),need=Math.ceil(data.length/SEC);let avail=this.free()/SEC;if(old)avail+=Math.ceil(old.len/SEC);if(need>avail)return 2;
let o=old?old.o:-1;if(!old){for(const x of this.slots())if(!this.img[x]){o=x;break}if(o<0)return 7}
if(old)this.del(name);let prev=0,first=0,s=this.h(5);for(let p=0;p<data.length;p+=SEC){while(this.fat(s))s++;this.fat(s,0xffff);if(prev)this.fat(prev,s);else first=s;this.img.fill(0,s*SEC,s*SEC+SEC);this.img.set(data.subarray(p,p+SEC),s*SEC);prev=s}
this.img.fill(0,o,o+DE);this.img[o]=type.charCodeAt(0);for(let i=0;i<16;i++)this.img[o+1+i]=(name.charCodeAt(i)||32);
this.dv.setUint16(o+17,addr,true);this.dv.setUint16(o+19,data.length&0xffff,true);this.img[o+21]=data.length>>16;this.dv.setUint16(o+22,first,true);this.dv.setUint32(o+24,Date.now()/1000,true);return 0}}
const DRIVES={'D1':{sec:560,dir:8,label:'D1:  仮想 FDD（140KB）'},'D2':{sec:560,dir:8,label:'D2:  仮想 FDD（140KB）'},'H1':{sec:16384,dir:64,label:'H1:  仮想 HDD（4MB）'}};
const ERR=['OK','FILE NOT FOUND','DISK FULL','BAD FILE NAME','NO SUCH DRIVE','WRONG FILE TYPE','FILE TOO BIG','DIRECTORY FULL'];
const ERRJ=['成功','ファイルがありません','ディスクがいっぱいです','ファイル名が正しくありません（英数字と . _ - で 16 文字まで）','そのドライブはありません','ファイルの種類が違います','ファイルが大きすぎます','ファイルの数が上限です'];
// ファイル単位で働く「賢い」ディスク装置。レジスタは 4 つ（命令/結果・名前・データ・終わり）
class DiskController{
constructor(){this.vol={};for(const d in DRIVES){const v=new Volume(Volume.size(DRIVES[d].sec));v.format(DRIVES[d].dir);this.vol[d]=v}
this.par='';this.st=0;this.buf=new Uint8Array(0);this.pos=0;this.w=null;this.onchange=()=>{}}
parse(s){s=s.trim().toUpperCase();const m=/^(?:([A-Z]\d*):)?(.*)$/.exec(s),d=m[1]||'D1';if(!this.vol[d])return{e:4};return{d,name:m[2],e:m[2]&&!/^[A-Z0-9][A-Z0-9._-]{0,15}$/.test(m[2])?3:0}}
wr(r,v){if(r===0)this.cmd(v);else if(r===1)this.par+=String.fromCharCode(v&127);else if(r===2&&this.w&&this.w.n<this.w.b.length)this.w.b[this.w.n++]=v}
rd(r){if(r===0)return this.st;if(r===2)return this.pos<this.buf.length?this.buf[this.pos++]:0;if(r===3)return this.pos<this.buf.length?0:0x80;return 0}
text(s){this.buf=Uint8Array.from(s,c=>c==='\n'?13:c.charCodeAt(0));this.pos=0}
cmd(c){if(c&0x80){this.st=c&127;return}
if(c===0){this.par='';return}
if(c===9){this.text(ERR[this.st]||'DISK ERROR');return}
const p=this.parse(this.par);
if(c===3){const w=this.w;this.w=null;if(!w){this.st=3;return}this.st=this.vol[w.d].write(w.name,String.fromCharCode(w.b[0]),w.b[1]|w.b[2]<<8,w.b.subarray(3,w.n));this.onchange(w.d);return}
this.st=p.e;if(p.e)return;const v=this.vol[p.d];
if(c===4){const l=v.list();this.text('\nDRIVE '+p.d+':'+l.map(e=>`\n${e.type} ${e.name.padEnd(17)}${e.type==='P'?'$'+Asm6502.hex(e.addr,4):'     '}${String(e.len).padStart(8)}`).join('')+`\n${l.length} FILES  ${v.free()} BYTES FREE\n`);return}
if(!p.name){this.st=3;return}
if(c===1){const f=v.read(p.name);if(!f){this.st=1;return}if(f.len>65535){this.st=6;return}this.buf=new Uint8Array(f.len+5);this.buf.set([f.type.charCodeAt(0),f.addr&255,f.addr>>8,f.len&255,f.len>>8]);this.buf.set(f.data,5);this.pos=0}
else if(c===2)this.w={d:p.d,name:p.name,b:new Uint8Array(65540),n:0};
else if(c===5){if(v.del(p.name))this.onchange(p.d);else this.st=1}}}
G.Cassette=Cassette;G.Volume=Volume;G.DiskController=DiskController;G.DRIVES=DRIVES;G.DISKERR=ERRJ;
})(typeof window!=='undefined'?window:globalThis);
// ===== 6522 VIA（PET で使用） =====
class Via{
constructor(now,out){this.now=now;this.out=out;this.reset()}
reset(){this.r=new Uint8Array(16);this.ifr=0;this.ier=0;this.t1=0xffff;this.t1s=0;this.t1on=false;this.t2=0xffff;this.t2s=0;this.t2on=false;this.lat1=0;this.lat2=0}
update(t){if(this.t1on&&t-this.t1s>this.t1){this.ifr|=0x40;if(this.r[11]&0x40){const p=this.lat1+2;let e=this.t1s+this.t1+2;if(t>=e)e+=Math.floor((t-e)/p)*p;this.t1s=e;this.t1=this.lat1;}else this.t1on=false}
if(this.t2on&&t-this.t2s>this.t2){this.ifr|=0x20;this.t2on=false}}
get irq(){return(this.ifr&this.ier&0x7f)!==0}
// 次に割り込みが起きうる時刻
get next(){let n=Infinity;if(this.t1on&&this.ier&0x40)n=this.t1s+this.t1+1;if(this.t2on&&this.ier&0x20)n=Math.min(n,this.t2s+this.t2+1);return n}
rd(a){const t=this.now();this.update(t);switch(a){
case 4:this.ifr&=~0x40;return(this.t1-(t-this.t1s))&255;case 5:return(this.t1-(t-this.t1s))>>8&255;case 6:return this.lat1&255;case 7:return this.lat1>>8;
case 8:this.ifr&=~0x20;return(this.t2-(t-this.t2s))&255;case 9:return(this.t2-(t-this.t2s))>>8&255;case 13:return this.ifr|(this.irq?0x80:0);case 14:return this.ier|0x80;default:return this.r[a]}}
wr(a,v){const t=this.now();this.update(t);this.r[a]=v;switch(a){
case 4:case 6:this.lat1=this.lat1&0xff00|v;break;case 7:this.lat1=this.lat1&255|v<<8;this.ifr&=~0x40;break;
case 5:this.lat1=this.lat1&255|v<<8;this.t1=this.lat1;this.t1s=t;this.t1on=true;this.ifr&=~0x40;break;
case 8:this.lat2=v;break;case 9:this.t2=this.lat2|v<<8;this.t2s=t;this.t2on=true;this.ifr&=~0x20;break;
case 13:this.ifr&=~v;break;case 14:this.ier=v&0x80?this.ier|(v&0x7f):this.ier&~v;break}
if(this.out)this.out(a,v)}}
globalThis.Via=Via;
