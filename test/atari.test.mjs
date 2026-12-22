// Atari 800 の通しテスト：node test/atari.test.mjs
import {boot} from './harness.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'ok   ':'FAIL ')+n);if(!c){bad++;if(x!==undefined)console.log(x)}};const has=(n,s,...w)=>ok(n,w.every(x=>s.includes(x)),s);
const m=boot('atari');m.run(3e7);const t=(s,x=6e7)=>{m.type('GRAPHICS 0\r',3e7);return m.type(s,x)},u=(s,x=6e7)=>m.type(s,x);
has('起動',m.text(),'22783 BYTES FREE','RETRO-6502 BASIC','OK');
has('計算',t('PRINT 1/3;SQR(2)\rPRINT 2^10;"AABBCC"\r'),' .333333333  1.41421356',' 1024 AABBCC');has('エラー',t('FOO\r'),'?SN ERROR');
has('ディスク',t('10 PRINT "FILE OK"\rSAVE "T1"\rNEW\rLOAD "T1"\rRUN\rCATALOG\r'),'FILE OK','B T1');has('H1',t('SAVE "H1:X"\rCATALOG "H1:"\r'),'DRIVE H1:','B X');has('ない名前',t('LOAD "NOPE"\r'),'FILE NOT FOUND','?IO ERROR');
t('SAVE\r\r',2e8);m.run(2e6);for(let i=0;i<4e5;i++)m.step();m.frame(m.cpu.cycles);ok('カセットに書く',m.cass.seconds(m.cass.length)>15,m.cass.length);
has('カセットから読む',t('NEW\rLOAD\r\rRUN\r',2e8),'FILE OK');
{const f=Float32Array.from(m.cass.toWav().subarray(44),x=>(x-128)/128);m.cass.set(Cassette.fromSamples(f,44100,1789773));has('WAV 往復',t('NEW\rLOAD\r\rRUN\r',2e8),'FILE OK')}
has('INPUT',t('NEW\r10 INPUT "NAME";A$:PRINT "HI ";A$\rRUN\rBOB\r'),'NAME? BOB','HI BOB');
t('NEW\r10 GRAPHICS 7+16:COLOR 2:PLOT 0,0:DRAWTO 159,95:X=PEEK(88)+256*PEEK(89):A=PEEK(X):B=PEEK(X+95*40+39)\r20 GRAPHICS 0:PRINT "P";A;B\r');has('PLOT DRAWTO',u('RUN\r'),'P 128  2');
has('POSITION SETCOLOR',t('POSITION 10,5:PRINT "HERE":SETCOLOR 2,3,4:PRINT PEEK(710)\r'),'HERE',' 52');has('範囲外',t('SETCOLOR 9,0,0\r'),'?FC ERROR');u('SETCOLOR 2,9,4\r');
{m.audio(44100);u('SOUND 0,121,10,10\r');m.audio(44100);m.run(1);for(let i=0;i<60000;i++)m.step();const a=m.audio(44100);let z=0;for(let i=1;i<a.length;i++)if(a[i]>0!==a[i-1]>0)z++;const hz=z/2/(a.length/44100);ok('SOUND 0,121 は約 262Hz（'+hz.toFixed(0)+'）',Math.abs(hz-262)<8);u('SOUND 0,0,0,0\r')}
m.paste('NEW\r10 GOTO 10\rRUN\r');m.run(3e7);m.key(3);m.run(1e7);has('BREAK',m.text(),'BREAK IN  10');
u('NEW\r10 GET A$:PRINT "<";A$;">":GOTO 10\rRUN\r',2e7);m.key(65);m.run(4e6);m.key(3);m.run(1e7);has('GET',m.text(),'<A>','BREAK IN  10');
has('モニター',u('BYE\r600:A2 05 CA D0 FD 60\r600L\r'),'0603: D0 FD     BNE $0602');has('ステップ',u('600SS\r'),'X=04');has('ブレーク',u('602K\r600R\r'),'X=05');has('戻る',u('U\rG\rQ\rPRINT 42\r'),'OK',' 42');
has('RESET でプログラムが残る',(u('NEW\r10 REM KEEP ME\r'),m.reset()||m.cpu.reset(),m.run(3e7),u('LIST\r')),'KEEP ME');
console.log(bad?bad+' 件失敗':'すべて成功');process.exitCode=bad?1:0;
