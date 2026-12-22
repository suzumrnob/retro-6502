// Apple I ・モニター・BASIC・カセット・ディスクの通しテスト：node test/apple1.test.mjs
import {load,boot,get} from './harness.mjs';load();
let bad=0;const ok=(n,c,x)=>{console.log((c?'ok   ':'FAIL ')+n);if(!c){bad++;if(x!==undefined)console.log(JSON.stringify(x))}};
const has=(n,s,...w)=>ok(n,w.every(x=>s.includes(x)),s);
let m=boot();m.run();ok('起動で \\ が出る',m.take()==='\\\n');
// ---- モニター ----
has('書き込みと表示',m.type('300: A9 C1 20 EF FF 18 69 01 C9 DB D0 F6 4C 1F FF\r300.30E\r'),'0300: A9 C1 20 EF FF 18 69 01\n0308: C9 DB D0 F6 4C 1F FF');
has('実行',m.type('300R\r'),'ABCDEFGHIJKLMNOPQRSTUVWXYZ');
has('逆アセンブル',m.type('300L\r'),'0302: 20 EF FF  JSR $FFEF','030A: D0 F6     BNE $0302');
has('ステップ',m.type('300SS\r'),'0302: 20 EF FF','FFEF: 4C');
has('ブレーク',m.type('302K\r300R\r'),'A=C1');has('続き',m.type('G\r'),'A\n','A=C2');ok('命令は元のまま',m.mem[0x302]===0x20);
has('解除して続き',m.type('U\rG\r'),'BCDEFGHIJKLMNOPQRSTUVWXYZ');
has('ROM には置けない',m.type('F800K\r'),'\\');
{// 逆アセンブラが JS 版と全命令で一致するか
let e=0;for(let op=0;op<256;op++){if(OPS6502[op].ill)continue;m.mem.set([op,0x85,0x34],0x300);const js=Asm6502.dis(a=>m.mem[a],0x300).t;const o=m.type('300L\r').split('\n').find(l=>l.startsWith('0300:'));if(o.slice(16).trim()!==js){e++;console.log(o,'|',js)}}ok('逆アセンブル 151 命令',e===0)}
{// 1命令実行が CPU の直接実行と一致するか（分岐・JSR・RTS・スタック・10進）
const src=` .ORG $300
 LDX #3
L JSR S
 DEX
 BNE L
 SED
 CLC
 LDA #$19
 ADC #$28
 CLD
 PHA
 LDA #<T
 STA $380
 LDA #>T
 STA $381
 JMP ($380)
S TYA
 PHA
 INY
 PLA
 RTS
T PLP
 PHP
 PLA
 LDA #0
 BEQ E
 NOP
E NOP`;
const r=Asm6502.assemble(src);if(r.errors.length)throw r.errors;for(const[a,b]of r.bytes)m.mem[a]=b;const end=r.sym.get('E');
m.type('X\r');const Z=0x32;const mm=new Uint8Array(65536);for(const[a,b]of r.bytes)mm[a]=b;const c=new CPU6502({rd:a=>mm[a],wr:(a,v)=>{mm[a]=v}});
c.a=m.mem[Z];c.x=m.mem[Z+1];c.y=m.mem[Z+2];c.p=m.mem[Z+3];c.s=m.mem[Z+4];c.pc=0x300;let e=0,n=0;m.type('300S\r');c.step();
while(c.pc!==end&&n++<100){const z=m.mem;if((z[0x30]|z[0x31]<<8)!==c.pc||z[Z]!==c.a||z[Z+1]!==c.x||z[Z+2]!==c.y||(z[Z+3]&0xcf)!==(c.p&0xcf)||z[Z+4]!==c.s){e++;console.log('step',n,c.pc.toString(16),[...z.slice(0x30,0x37)].map(x=>x.toString(16)),c.a,c.x,c.y,c.p,c.s);break}m.type('S\r');c.step()}ok('1命令実行の一致 ('+n+' 命令)',e===0&&n>20)}
// ---- DOS ----
m=boot();m.run();m.take();m.type('300: A9 C1 20 EF FF 4C 1F FF\r');
has('/SAVE /CAT',m.type('/SAVE T1 300.307\r/CAT\r'),'P T1 ','$0300','8\n','1 FILES');m.type('300: 0 0 0 0\r');
has('/LOAD',m.type('/LOAD T1\r300.307\r'),'0300.0307','0300: A9 C1 20 EF FF 4C 1F FF');has('/RUN',m.type('/RUN T1\r'),'\nA\n');has('/DEL',m.type('/DEL T1\r/CAT\r'),'0 FILES');has('エラー',m.type('/LOAD T1\r'),'FILE NOT FOUND');
// ---- BASIC ----
const B=m.type('D400R\r\r\r');has('BASIC 起動',B,'48127 BYTES FREE','COPYRIGHT 1978 MICROSOFT','OK');
const p=(e,w)=>has('PRINT '+e,m.type('PRINT '+e+'\r'),w);
p('1/3',' .333333333');p('2^10',' 1024');p('SQR(2)*SQR(2)',' 2');p('SIN(1)',' .841470985');p('EXP(LOG(5))',' 5');p('1E38*10','?OV ERROR');p('-7/2','-3.5');p('NOT 5 AND 255','250');p('VAL("12.5")+LEN("ABC")',' 15.5');p('"A"<"B"','-1');
has('プログラム',m.type('10 FOR I=1 TO 3:PRINT I*I;:NEXT:PRINT\r20 READ A$:PRINT A$\r30 DATA "HELLO, 6502"\rRUN\r'),' 1  4  9 ','HELLO, 6502');
has('文字列のごみ集め',m.type('NEW\r10 A$="":FOR I=1 TO 200:A$=A$+"X":NEXT:PRINT LEN(A$);FRE(0)+65536>40000\rRUN\r'),' 200 -1');
m.type('NEW\r10 PRINT "FILE TEST"\r');m.type('SAVE "ONE"\rSAVE "H1:TWO"\r');has('CATALOG',m.type('CATALOG\r'),'DRIVE D1:','B ONE');has('CATALOG H1:',m.type('CATALOG "H1:"\r'),'B TWO');
has('LOAD',m.type('NEW\rLOAD "H1:TWO"\rRUN\r'),'FILE TEST');has('ない名前',m.type('LOAD "NOPE"\r'),'FILE NOT FOUND','?IO ERROR');
const tick=()=>{m.cpu.cycles+=1e6;m.frame(m.cpu.cycles)};
m.type('SAVE\r');tick();const s1=m.cass.length;m.type('NEW\r10 PRINT "SECOND"\rSAVE\r');tick();ok('カセットに 2 本',m.cass.length>s1);
has('カセット 1 本目',m.type('NEW\rLOAD\rRUN\r'),'FILE TEST');has('カセット 2 本目',m.type('NEW\rLOAD\rRUN\r'),'SECOND');
{// WAV に書き出して読み直しても使えるか
const w=m.cass.toWav(),f=Float32Array.from(w.subarray(44),x=>(x-128)/128),Cs=get('MACHINES')&&Cassette;m.cass.set(Cs.fromSamples(f,44100,1022727));has('WAV 往復',m.type('NEW\rLOAD\rRUN\r'),'FILE TEST');
const g=f.map((x,i)=>(i?f[i-1]*.5:0)+x*.3+Math.sin(i*1.7)*.02);m.cass.set(Cs.fromSamples(g,44100,1022727));has('なまった WAV',m.type('NEW\rLOAD\rRUN\r'),'FILE TEST')}
m.cass.set(new Uint16Array(0));m.paste('LOAD\r');m.run(5e6);m.key(27);m.run();has('空テープはキーで中止',m.take(),'?IO ERROR');
m.paste('NEW\r10 GOTO 10\rRUN\r');m.run(3e6);m.key(3);m.run();has('Ctrl-C',m.take(),'BREAK IN  10');
m.type('NEW\r10 GET A$:PRINT "<";A$;">":GOTO 10\rRUN\r');m.key(65);m.run();has('GET',m.take(),'<A>');m.key(3);m.run();has('GET 中の Ctrl-C',m.take(),'BREAK IN  10');has('CONT',m.type('CONT\r'),'');m.key(66);m.run();has('CONT 後の GET',m.take(),'<B>');m.key(3);m.run();m.take();
m.paste('NEW\r10 FOR I=1 TO 300:NEXT:INPUT A$:PRINT "[";A$;"]"\rRUN\r');m.run(2.2e6);for(const c of'AB1\r')m.key(c.charCodeAt(0)),m.cpu.cycles;m.run();has('先行入力',m.take(),'[AB1]');
m.type('NEW\r10 GET A$\r');
has('BYE と復帰',m.type('BYE\r0R\rLIST\r'),'\\','10 GET A$');
// ---- ディスクの中身 ----
{const v=m.disk.vol.D2;v.format(8);const free=v.free();let i=0,e;const d=new Uint8Array(5000).map((_,i)=>i*7);while(!(e=v.write('F'+i,'T',0,d)))i++;ok('いっぱいまで書く ('+i+' 個, エラー '+e+')',e===2&&i>20);ok('読み戻し',v.read('F'+(i-1)).data.every((x,j)=>x===d[j]));for(let k=0;k<i;k+=2)v.del('F'+k);const big=new Uint8Array(60000).map((_,i)=>i*13);ok('すき間に書く',v.write('BIG','T',0,big)===0&&v.read('BIG').data.every((x,j)=>x===big[j]));for(const f of v.list())v.del(f.name);ok('全部消すと空きが戻る',v.free()===free)}
console.log(bad?bad+' 件失敗':'すべて成功');process.exitCode=bad?1:0;
