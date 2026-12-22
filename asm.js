// 6502 アセンブラ／逆アセンブラ（MOS Technology 標準表記）
(function(G){
const OPS=G.OPS6502,MLEN=G.MLEN6502;
const hex=(v,n)=>(v>>>0).toString(16).toUpperCase().padStart(n,'0');
// ニーモニック → {モード: 命令コード}（公式命令だけ）
const ENC={};OPS.forEach((o,i)=>{if(!o.ill)(ENC[o.m]=ENC[o.m]||{})[o.mode]=i});
const DIRS=new Set(['.ORG','.BYTE','.BYT','.WORD','.DBYTE','.RES','.DS','.END','.OPT','.PAGE','.PAG','.SKIP','.SKI','.TITLE','.TEXT','.FILL']);
// ---- 式 ----
function lex(s){const t=[];let i=0;
while(i<s.length){const ch=s[i];
if(ch===' '||ch==='\t'){i++;continue}
let m;const r=s.slice(i);
if(m=/^\$([0-9A-Fa-f]+)/.exec(r))t.push({k:'n',v:parseInt(m[1],16)});
else if(m=/^%([01]+)/.exec(r))t.push({k:'n',v:parseInt(m[1],2)});
else if(m=/^@([0-7]+)/.exec(r))t.push({k:'n',v:parseInt(m[1],8)});
else if(m=/^[0-9]+/.exec(r)){t.push({k:'n',v:parseInt(m[0],10)});if(/^[A-Za-z_]/.test(r.slice(m[0].length)))throw'数値が不正です（16進は $ を付けます）: '+r}
else if(ch==="'"||ch==='"'){if(r.length<2)throw'文字がありません';const q=r[1]===ch&&r[2]===ch;t.push({k:'n',v:r.charCodeAt(1)});i+=q?3:2;if(s[i]===ch)i++;continue}
else if(m=/^[A-Za-z_.][A-Za-z0-9_.$]*/.exec(r))t.push({k:'s',v:m[0].toUpperCase()});
else if('+-*/&|!^()[]<>'.includes(ch)){t.push({k:'o',v:ch});i++;continue}
else throw'不正な文字 '+ch;
i+=m[0].length}
return t}
// 未定義シンボルがあると ctx.undef=true
function evalExpr(str,ctx){const t=lex(str);let p=0;const isO=o=>t[p]&&t[p].k==='o'&&t[p].v===o;
function prim(){const x=t[p++];if(!x)throw'式がありません';
if(x.k==='n')return x.v;
if(x.k==='s'){const v=ctx.sym.get(x.v);if(v===undefined){if(ctx.strict)throw'未定義のシンボル: '+x.v;ctx.undef=true;return 0}return v}
if(x.v==='(' ){const v=low();if(!isO(')'))throw'括弧が閉じていません';p++;return v}
if(x.v==='['){const v=low();if(!isO(']'))throw'括弧が閉じていません';p++;return v}
if(x.v==='-')return -prim();if(x.v==='+')return prim();if(x.v==='*')return ctx.pc;
throw'式が不正です: '+str.trim()}
function mul(){let v=prim();for(;;){if(isO('*')){p++;v*=prim()}else if(isO('/')){p++;const d=prim();if(!d){if(ctx.undef)v=0;else throw'0で割りました'}else v=Math.trunc(v/d)}else return v}}
function add(){let v=mul();for(;;){if(isO('+')){p++;v+=mul()}else if(isO('-')){p++;v-=mul()}else return v}}
function bit(){let v=add();for(;;){if(isO('&')){p++;v&=add()}else if(isO('|')||isO('!')){p++;v|=add()}else if(isO('^')){p++;v^=add()}else return v}}
function low(){if(isO('<')){p++;return low()&255}if(isO('>')){p++;return low()>>8&255}return bit()}
const v=low();if(p<t.length)throw'式の後に余分な文字があります: '+str.trim();return v}
// ---- 行の分解 ----
// 引用符の中を守りながら 1 文字ずつ調べる。'A のように閉じない 1 文字定数も許す
function scan(s,fn){let i=0;while(i<s.length){const ch=s[i];
if(ch==="'"||ch==='"'){let j=s.indexOf(ch,i+1);if(j===i+1&&s[j+1]===ch)j=s.indexOf(ch,j+2);
const semi=s.indexOf(';',i+2),comma=s.indexOf(',',i+2);
if(j<0||(semi>=0&&semi<j&&!/^[\s,]*(;|$)/.test(s.slice(j+1))&&j-i>40))j=Math.min(i+1,s.length-1);
i=j+1;continue}
if(fn(ch,i)===false)return i;i++}return s.length}
function stripComment(s){return s.slice(0,scan(s,ch=>ch===';'?false:undefined))}
function splitArgs(s){const out=[];let st=0,d=0;scan(s,(ch,i)=>{if(ch==='('||ch==='[')d++;else if(ch===')'||ch===']')d--;else if(ch===','&&d===0){out.push(s.slice(st,i).trim());st=i+1}});out.push(s.slice(st).trim());return out}
function parseLine(raw){const s=stripComment(raw).replace(/\s+$/,'');let r=s,label=null,m;
if(!r.trim())return{};
if(m=/^\s*\*\s*=\s*(.*)$/.exec(r))return{op:'.ORG',arg:m[1]};
if(m=/^\s*([A-Za-z_][A-Za-z0-9_.$]*)\s*=\s*(.*)$/.exec(r))return{label:m[1].toUpperCase(),op:'=',arg:m[2]};
if(m=/^\s*([A-Za-z_][A-Za-z0-9_.$]*)(:?)(?=\s|:|$|\*|\.)/.exec(r)){const w=m[1].toUpperCase();if(m[2]||!ENC[w]){label=w;r=r.slice(m[0].length)}}
r=r.trim();if(!r)return{label};
if(m=/^\*\s*=\s*(.*)$/.exec(r))return{label,op:'.ORG',arg:m[1],after:false};
m=/^(\.?[A-Za-z]+)\s*(.*)$/.exec(r);if(!m)throw'命令が読めません: '+r;
const op=m[1].toUpperCase();if(!ENC[op]&&!DIRS.has(op))throw(label&&!DIRS.has('.'+op)?'知らない命令です: ':'知らない命令です: ')+op;
return{label,op,arg:m[2]}}
// オペランドの形 → [モード候補, 式]
function operand(op,arg){const a=arg.trim(),E=ENC[op];let m;
if(a===''||(/^A$/i.test(a)&&E.acc!==undefined))return[E.acc!==undefined&&(a||E.imp===undefined)?'acc':'imp',null];
if(E.rel!==undefined)return['rel',a];
if(a[0]==='#')return['imm',a.slice(1)];
if(m=/^\((.*),\s*X\s*\)$/i.exec(a))return['izx',m[1]];
if(m=/^\((.*)\)\s*,\s*Y$/i.exec(a))return['izy',m[1]];
if(op==='JMP'&&(m=/^\((.*)\)$/.exec(a)))return['ind',m[1]];
if(m=/^(.*),\s*X$/i.exec(a))return['?x',m[1]];
if(m=/^(.*),\s*Y$/i.exec(a))return['?y',m[1]];
return['?',a]}
function strBytes(a){const q=a[0];if((q==="'"||q==='"')&&a.length>3&&a[a.length-1]===q)return[...a.slice(1,-1).split(q+q).join(q)].map(c=>{const v=c.charCodeAt(0);if(v>255)throw'全角文字は使えません: '+c;return v});return null}
function assemble(src){
const lines=src.split(/\r?\n/),sym=new Map(),bytes=new Map(),errors=[],list=[];let start=null;const pend=[],dec=[];
const err=(i,e)=>{if(typeof e!=='string')throw e;if(!errors.some(x=>x.line===i+1))errors.push({line:i+1,msg:e})};
const parsed=lines.map((l,i)=>{try{return parseLine(l)}catch(e){err(i,e);return{}}});
for(let pass=1;pass<=2;pass++){let pc=0;const strict=pass===2;
if(pass===2){// 後ろの定義を参照する = をまとめて解決
let n=pend.length+1;while(pend.length&&n--){for(let k=pend.length-1;k>=0;k--){const q=pend[k],c={sym,pc:q.pc};try{const v=evalExpr(q.arg,c);if(!c.undef){sym.set(q.label,v);pend.splice(k,1)}}catch(e){err(q.i,e);pend.splice(k,1)}}}}
for(let i=0;i<parsed.length;i++){const L=parsed[i];const at=pc;let out=null;
try{
const ev=(s,must)=>{const c={sym,pc,strict:strict||must};const v=evalExpr(s,c);ev.undef=!!c.undef;return v};
if(L.label&&L.op!=='='&&pass===1){if(/^[AXY]$/.test(L.label))throw'A・X・Y はラベルに使えません';if(sym.has(L.label))throw'ラベルが二重に定義されています: '+L.label;sym.set(L.label,L.op==='.ORG'?ev(L.arg,true):pc)}
if(L.op==='='){if(pass===1){if(/^[AXY]$/.test(L.label))throw'A・X・Y はシンボルに使えません';if(sym.has(L.label)||pend.some(q=>q.label===L.label))throw'シンボルが二重に定義されています: '+L.label;const v=ev(L.arg);if(ev.undef)pend.push({label:L.label,arg:L.arg,i,pc});else sym.set(L.label,v)}else if(!sym.has(L.label))ev(L.arg);if(pass===2)list[i]={eq:sym.get(L.label)};continue}
if(!L.op){if(pass===2&&L.label)list[i]={a:pc,b:[]};continue}
switch(L.op){
case'.ORG':pc=ev(L.arg,true)&0xffff;if(pass===2)list[i]={a:pc,b:[]};continue;
case'.RES':case'.DS':case'.FILL':{const a=splitArgs(L.arg),n=ev(a[0],true);if(n<0||n>65536)throw'大きさが不正です';if(a[1]!==undefined){const v=ev(a[1])&255;out=Array(n).fill(v)}else{if(pass===2)list[i]={a:pc,b:[]};pc=(pc+n)&0xffff;continue}break}
case'.BYTE':case'.BYT':case'.TEXT':out=[];for(const a of splitArgs(L.arg)){const s=strBytes(a);if(s)out.push(...s);else{const v=ev(a);if(v<-128||v>255)throw'1 バイトに入りません: '+a;out.push(v&255)}}break;
case'.WORD':out=[];for(const a of splitArgs(L.arg)){const v=ev(a);out.push(v&255,v>>8&255)}break;
case'.DBYTE':out=[];for(const a of splitArgs(L.arg)){const v=ev(a);out.push(v>>8&255,v&255)}break;
case'.END':if(pass===2&&L.arg.trim())start=ev(L.arg)&0xffff;i=parsed.length;continue;
case'.OPT':case'.PAGE':case'.PAG':case'.SKIP':case'.SKI':case'.TITLE':continue;
default:{const E=ENC[L.op];let[md,ex]=operand(L.op,L.arg);let v=0;
if(ex!==null)v=ev(ex);
if(md[0]==='?'){const x=md[1]||'',zp='zp'+x,ab=x?'ab'+x:'abs';
if(pass===1)dec[i]=(E[zp]!==undefined&&(E[ab]===undefined||(!ev.undef&&v>=0&&v<256)))?zp:ab;md=dec[i]}
const code=E[md];if(code===undefined)throw`${L.op} ではこの書き方は使えません: ${L.arg.trim()||'(オペランドなし)'}`;
if(MLEN[md]===1)out=[code];
else if(md==='rel'){const d=v-(pc+2);if(strict&&(d<-128||d>127))throw`分岐先が遠すぎます（${d} バイト。-128～127 まで）`;out=[code,d&255]}
else if(MLEN[md]===2){if(strict&&(v<-128||v>255))throw(md==='imm'?'1 バイトに入りません: ':'ゼロページの番地ではありません: ')+ex.trim();out=[code,v&255]}
else out=[code,v&255,v>>8&255]}}
if(pass===2){list[i]={a:at,b:out};out.forEach((b,k)=>{const a=(at+k)&0xffff;if(bytes.has(a)&&!errors.length)err(i,`番地 $${hex(a,4)} に二重に書いています`);bytes.set(a,b)})}
pc=(pc+out.length)&0xffff;
}catch(e){err(i,e);if(out===null&&L.op&&ENC[L.op])pc=(pc+(L.arg?3:1))&0xffff}}}
errors.sort((a,b)=>a.line-b.line);return{errors,bytes,start,sym,lines,list}}
function listingText(r){return r.lines.map((l,i)=>{const e=r.list[i],er=r.errors.find(x=>x.line===i+1);let h='';
if(e&&e.eq!==undefined)h='       ='+hex(e.eq&0xffff,4);else if(e){h=hex(e.a,4)+'  '+e.b.slice(0,3).map(b=>hex(b,2)).join(' ')+(e.b.length>3?'+':'')}
return(er?'*** '+er.msg+'\n':'')+h.padEnd(17)+l}).join('\n')}
// ---- 逆アセンブル ---- rd(番地)→値, 戻り値 {n:バイト数, t:文字列, ill}
function dis(rd,a){const o=OPS[rd(a)],n=MLEN[o.mode],b1=rd((a+1)&0xffff),w=b1|rd((a+2)&0xffff)<<8;let s='';
switch(o.mode){case'acc':s='A';break;case'imm':s='#$'+hex(b1,2);break;case'zp':s='$'+hex(b1,2);break;case'zpx':s='$'+hex(b1,2)+',X';break;case'zpy':s='$'+hex(b1,2)+',Y';break;
case'izx':s='($'+hex(b1,2)+',X)';break;case'izy':s='($'+hex(b1,2)+'),Y';break;case'abs':s='$'+hex(w,4);break;case'abx':s='$'+hex(w,4)+',X';break;case'aby':s='$'+hex(w,4)+',Y';break;
case'ind':s='($'+hex(w,4)+')';break;case'rel':s='$'+hex((a+2+(b1<128?b1:b1-256))&0xffff,4)}
return{n,t:(o.ill?'*':'')+o.m+(s?' '+s:''),ill:o.ill}}
G.Asm6502={assemble,dis,hex,listingText,evalExpr};
})(typeof window!=='undefined'?window:globalThis);
