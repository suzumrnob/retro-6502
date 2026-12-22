// Microsoft の m6502.asm（PDP-10 の MACRO-10 用）を MOS 標準表記に変換し、
// RETRO-6502 用の入出力（SAVE / LOAD / CATALOG / BYE）などを足す。
//   git clone https://github.com/microsoft/BASIC-M6502
//   node tools/convert-basic.mjs BASIC-M6502/m6502.asm
// 機種ごとの設定と追加部分は tools/targets/*.mjs にある。結果は basic-機種.js
// 条件アセンブルは CONFIG で解決し、マクロは展開する。元のコメントは残す。
import fs from 'node:fs';
const [inp,...only]=process.argv.slice(2);
const ORIG=fs.readFileSync(inp,'latin1').replace(/[\r\f]/g,'').toUpperCase();
const MIT='Copyright (c) Microsoft Corporation.  MIT License';
function convert(T){let src=ORIG;const CONFIG=T.config,EQU=T.equ;
// \x01 で始まる行は MOS 表記のまま通す
const raw=s=>s.replace(/^\n+|\s+$/g,'').split('\n').map(l=>'\x01'+l).join('\n')+'\n';
function patch(name,from,to){const n=src.split(from).length-1;if(n!==1)throw new Error(`変更「${name}」の場所が ${n} か所見つかりました`);src=src.replace(from,()=>to)}
T.patches(patch,raw);
// ---- MACRO-10 の式 ----
const consts=new Map(Object.entries(CONFIG)),assigned=new Map();let radix=10;
function tok(s){const t=[];let i=0;while(i<s.length){const r=s.slice(i);let m;
if(/^\s/.test(r)){i++;continue}
if(m=/^\^O([0-7]+)/.exec(r))t.push({n:parseInt(m[1],8),h:1});else if(m=/^\^D([0-9]+)/.exec(r))t.push({n:+m[1]});
else if(m=/^"(.)"/.exec(r))t.push({n:m[1].charCodeAt(0),q:m[1]});
else if(m=/^[0-9]+/.exec(r))t.push({n:[...m[0]].reduce((a,d)=>a*radix+ +d,0)});
else if(m=/^[A-Z$%.][A-Z0-9$%.]*/i.exec(r))t.push({s:m[0].slice(0,6)}); // MACRO-10 の名前は先頭 6 文字だけが有効
else if(m=/^[-+*\/&!<>()]/.exec(r))t.push({o:m[0]});else throw new Error('式: '+s);
i+=m[0].length}return t}
// 定数になれば数、ならなければ MOS の式の文字列を返す
function ex(s){const t=tok(s);let p=0;const o=c=>t[p]&&t[p].o===c;const S=v=>typeof v==='string'?v:v<0?'-'+(-v):fmt(v);
function prim(){const x=t[p++];if(!x)throw new Error('式が途中: '+s);if(x.n!==undefined)return x.n;
if(x.s){if(x.s==='.')return'*';const v=consts.get(x.s);if(v!==undefined)return v;return x.s}
if(x.o==='<'||x.o==='('){const v=add();p++;return typeof v==='string'&&/[-+*\/&]/.test(v)&&v!=='*'?'('+v+')':v}
if(x.o==='-'){const v=prim();return typeof v==='number'?-v:'-'+v}if(x.o==='+')return prim();throw new Error('式: '+s)}
const bin=(a,b,c)=>{if(typeof a==='number'&&typeof b==='number')return c==='+'?a+b:c==='-'?a-b:c==='*'?a*b:c==='/'?Math.trunc(a/b):c==='&'?a&b:a|b;
if(b===0&&(c==='+'||c==='-'))return a;if(typeof b==='number'&&b<0){c=c==='+'?'-':'+';b=-b}return S(a)+c+S(b)};
function log(){let v=prim();while(o('&')||o('!')){const c=t[p++].o;v=bin(v,prim(),c)}return v}
function mul(){let v=log();while(o('*')||o('/')){const c=t[p++].o;v=bin(v,log(),c)}return v}
function add(){let v=mul();while(o('+')||o('-')){const c=t[p++].o;v=bin(v,mul(),c)}return v}
const v=add();if(p<t.length)throw new Error('式の残り: '+s);return v}
const fmt=v=>v<10?String(v):v<256?'$'+v.toString(16).toUpperCase().padStart(2,'0'):'$'+v.toString(16).toUpperCase().padStart(4,'0');
const es=s=>{const v=ex(s);return typeof v==='number'?(v<0?'-'+(-v):fmt(v)):v};
const imm=s=>{const m=/^\s*"(.)"\s*$/.exec(s);if(m)return`#'${m[1]===`'`?`''`:m[1]}'`;const v=ex(s);return'#'+(typeof v==='number'?fmt(v&255):v)};
const known=s=>{const v=ex(s);if(typeof v!=='number')throw new Error('条件が定数でない: '+s);return v};
// ---- 出力 ----
const out=[];
function emit(label,op,arg,com){let l=(label||'').padEnd(8);if(op)l+=(op+(arg?' '+arg:''));if(com)l=l.padEnd(24)+(l.length>23?' ':'')+com;out.push(l.replace(/\s+$/,''))}
const IMM=new Set('LDAI LDXI LDYI CMPI CPXI CPYI ADCI SBCI ANDI ORAI EORI'.split(' ')),INDY=new Set('LDADY STADY CMPDY ADCDY SBCDY ANDDY ORADY EORDY'.split(' '));
const MN=new Set('ADC AND ASL BCC BCS BEQ BIT BMI BNE BPL BRK BVC BVS CLC CLD CLI CLV CMP CPX CPY DEC DEX DEY EOR INC INX INY JMP JSR LDA LDX LDY LSR NOP ORA PHA PHP PLA PLP ROL ROR RTI RTS SBC SEC SED SEI STA STX STY TAX TAY TSX TXA TXS TYA'.split(' '));
const q2=s=>`'${s.replace(/'/g,`''`)}'`;let lq=0,Q=null;
const dc=s=>s.length>1?`${q2(s.slice(0,-1))},'${s.slice(-1)}'+$80`:`'${s}'+$80`;
// [命令, オペランド] の並びを返す。マクロは展開する
function ins(w,a){let m;
if(IMM.has(w))return[[w.slice(0,3),imm(a)]];
if(INDY.has(w))return[[w.slice(0,3),`(${es(a)}),Y`]];
if(w==='JMPD')return[['JMP',`(${es(a)})`]];
if(m=/^(BCC|BCS|BEQ|BNE|BMI|BPL|BVC|BVS)A$/.exec(w))w=m[1];
if(MN.has(w)){a=a.replace(/,\s*$/,'').trim();if(!a||a==='A')return[[w,a]];
if(m=/^(.*),\s*([XY])$/.exec(a))return[[w,es(m[1])+','+m[2]]];return[[w,es(a)]]}
const W=()=>es(a),W1=()=>es(`<${a}>+1`),lo=()=>{const v=ex(a);return typeof v==='number'?'#'+fmt(v&255):'#<'+v},hi=()=>{const v=ex(a);return typeof v==='number'?'#'+fmt(v>>8&255):'#>'+v};
switch(w){
case'LDWD':return[['LDA',W()],['LDY',W1()]];case'LDWX':return[['LDA',W()],['LDX',W1()]];case'LDXY':return[['LDX',W()],['LDY',W1()]];
case'LDWDI':return[['LDA',lo()],['LDY',hi()]];case'LDWXI':return[['LDA',lo()],['LDX',hi()]];case'LDXYI':return[['LDX',lo()],['LDY',hi()]];
case'STWD':return[['STA',W()],['STY',W1()]];case'STWX':return[['STA',W()],['STX',W1()]];case'STXY':return[['STX',W()],['STY',W1()]];
case'CLR':return[['LDA','#0'],['STA',W()]];case'COM':return[['LDA',W()],['EOR','#$FF'],['STA',W()]];
case'PULWD':return[['PLA',''],['STA',W()],['PLA',''],['STA',W1()]];case'PSHWD':return[['LDA',W1()],['PHA',''],['LDA',W()],['PHA','']];
case'JEQ':return[['BNE','*+5'],['JMP',W()]];case'JNE':return[['BEQ','*+5'],['JMP',W()]];
case'INCW':{const l='INCW'+(++lq);return[['INC',W()],['BNE',l],['INC',W1()],[':'+l,'']]}
case'SYNCHK':return[['LDA',imm(a)],['JSR','SYNCHR']];
case'SKIP1':return[['.BYTE','$24']];case'SKIP2':return[['.BYTE','$2C']];
case'ACRLF':return[['.BYTE','13,10']];
case'ADR':return[['.WORD',es(a.replace(/^\((.*)\)$/,'$1'))]];
case'BLOCK':return[['.RES',es(a)]];case'ORG':return[['.ORG',es(a)]];case'EXP':return[['.BYTE',a.split(',').map(es).join(',')]];
case'XWD':return[['.BYTE',es(a.split(',')[1])]];
case'DT':return[['.BYTE',q2(a.slice(1,-1))]];case'DC':return[['.BYTE',dc(a.slice(1,-1))]];
case'DCI':Q++;return[['.BYTE',dc(a.slice(1,-1))]];case'DCE':Q+=2;return[['.BYTE',dc(a.slice(1,-1))]]}
return null}
const SKIP=/^(TITLE|SEARCH|SALL|PAGE|XLIST|LIST|\.XCREF|\.CREF|PRINTX|PURGE|END)$/;
// 1 文（ラベルの後ろ）を訳す
function stmt(label,body,com){
if(!body){if(label||com)emit(label,'','',com);return}
let m;
if(m=/^([A-Z$][A-Z0-9$]*)\s*==?\s*(.*)$/.exec(body)){const n=m[1].slice(0,6);if(n==='Q'){consts.delete('Q');if(Q!==null)consts.set('Q',Q);Q=known(m[2]);consts.set('Q',Q);return}
if(n in CONFIG)return;if(Q!==null)consts.set('Q',Q);const v=ex(m[2]);
if(typeof v==='number'){consts.set(n,v);if(assigned.has(n))out[assigned.get(n)]='';assigned.set(n,out.length);out.push((n.padEnd(8)+'= '+(v<0?'-'+(-v):fmt(v))).padEnd(24)+(com?' '+com:''))}
else out.push((n.padEnd(8)+'= '+v).padEnd(24)+(com?' '+com:''));return}
m=/^([.A-Z$][A-Z0-9$]*)(?=$|[\s("])\s*(.*)$/.exec(body);
if(m){const w=m[1],a=m[2].trim();if(w==='RADIX'){radix=+a;return}if(w==='SUBTTL'){out.push(';','; ===== '+a+' =====',';');return}if(SKIP.test(w)&&!(w==='END'&&label))return;
const r=ins(w,a);if(r){r.forEach(([op,ar],i)=>{if(op[0]===':')out.push(op.slice(1));else emit(i?'':label,op,ar,i?'':com)});return}}
emit(label,'.BYTE',es(body),com)}
// ---- 本体：条件・繰り返しを解きながら 1 行ずつ ----
let t=src.replace(/^\$Z::.*$/m,'').replace(/^IF2,<\n\tPURGE\tA,X,Y>\nIFNDEF.*\s*(END)?.*$/m,''),p=0;
function match(i){let d=0;for(;i<t.length;i++){if(t[i]==='<')d++;else if(t[i]==='>'&&--d===0)return i}throw new Error('> がない')}
let label='';
while(p<t.length){
if(t[p]==='\x01'){const e=t.indexOf('\n',p);out.push(t.slice(p+1,e));p=e+1;continue}
let m=/^[ \t]*/.exec(t.slice(p,p+80));let s=p+m[0].length;const rest=t.slice(s,s+400);
if(!label&&(m=/^([A-Z$%][A-Z0-9$]*):{1,2}!?/.exec(rest))){label=m[1].slice(0,6);p=s+m[0].length;continue}
if(m=/^IF([A-Z0-9]+)/.exec(rest)){const k=m[1];let lt=t.indexOf('<',s),cond;
if(k==='E'||k==='N'){const c=/^IF[EN]\s+/.exec(rest);let q=s+c[0].length,d=0,b=q;for(;;b++){if(t[b]==='<')d++;else if(t[b]==='>')d--;else if(t[b]===','&&d===0)break}
const v=known(t.slice(q,b));cond=k==='E'?v===0:v!==0;lt=t.indexOf('<',b)}else cond=k==='2';
const e=match(lt);t=t.slice(0,p)+(cond?t.slice(lt+1,e):'')+t.slice(e+1);
if(!label&&/^[ \t]*(;[^\n]*)?\n/.test(t.slice(p,p+200))&&!cond){const nl=t.indexOf('\n',p);p=nl+1}else if(!label&&cond&&t[p]==='\n')p++;continue}
if(m=/^REPEAT\s+([^,]+),</.exec(rest)){const n=known(m[1]),lt=s+m[0].length-1,e=match(lt),b=t.slice(lt+1,e);const inl=!b.includes('\n');t=t.slice(0,p)+Array(n).fill('\t'+b.trim()).join('\n')+t.slice(e+1);continue}
if(/^DEFINE\b/.test(rest)){const e=match(t.indexOf('<',s));p=t.indexOf('\n',e)+1;continue}
if(m=/^COMMENT\s+(.)/.exec(rest)){const st=s+m[0].length,e=t.indexOf(m[1],st);for(const l of t.slice(st,e).split('\n'))out.push(l.trim()?'; '+l.replace(/\t/g,'    '):';');p=t.indexOf('\n',e)+1;continue}
let e=t.indexOf('\n',p);if(e<0)e=t.length;const line=t.slice(p,e);p=e+1;
if(!line.trim()&&label&&!t.slice(e-0,e).length){// ラベルだけの行
emit(label);label='';continue}
let c=-1;for(let i=0;i<line.length;i++){if(line[i]==='"'&&line[i+2]==='"'){i+=2;continue}if(line[i]===';'){c=i;break}}
const body=(c<0?line:line.slice(0,c)).trim(),com=c<0?'':line.slice(c).replace(/\t/g,' ').trimEnd();
if(!body&&!label){out.push(com);continue}
try{stmt(label,body,com)}catch(er){er.message+='  行: '+line;throw er}
label=''}
// ---- 前書き ----
const head=`; ============================================================
; BASIC M6502 8K VER 1.1 BY MICRO-SOFT  -- RETRO-6502 ${T.name} 用移植版
;   原本: https://github.com/microsoft/BASIC-M6502  (m6502.asm)
;   Copyright (c) Microsoft Corporation.  MIT License
;   原本は PDP-10 の MACRO-10 用。tools/convert-basic.mjs で MOS 標準表記に
;   変換し、[RETRO-6502] と書いた所に入出力などを足した。
; ============================================================
;
; --- 機種に依存する番地 ---
${EQU.map(([n,v,c])=>`${n.padEnd(8)}= $${v.toString(16).toUpperCase().padStart(v<256?2:4,'0')}`.padEnd(24)+';'+c).join('\n')}
;
; --- 構成 ---
${Object.entries(CONFIG).filter(([n])=>!['REALIO'].includes(n)).map(([n,v])=>`${n.padEnd(8)}= ${v>255?'$'+v.toString(16).toUpperCase().padStart(4,'0'):v}`).join('\n')}
;`;
const text=head+'\n'+out.join('\n').replace(/\n(;?\s*\n){3,}/g,'\n;\n').trimEnd()+'\n        .END ROMLOC\n';
fs.writeFileSync(new URL('../basic-'+T.id+'.js',import.meta.url),`// Microsoft BASIC for 6502 v1.1 (MIT License, Copyright (c) Microsoft Corporation) の ${T.name} 用移植版
// tools/convert-basic.mjs が m6502.asm から作ったファイルです。直接編集しないでください。
const BASIC_SRC=String.raw\`${text.replace(/`/g,"'")}\`;
`);
console.log(T.id,'行数',text.split('\n').length)}
for(const f of fs.readdirSync(new URL('targets/',import.meta.url)).sort()){const T=(await import('./targets/'+f)).default;if(!only.length||only.includes(T.id))convert(T)}
