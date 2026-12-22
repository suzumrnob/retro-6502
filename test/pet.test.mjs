// PET 2001 の通しテスト：node test/pet.test.mjs
import {boot} from './harness.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'ok   ':'FAIL ')+n);if(!c){bad++;if(x!==undefined)console.log(x)}};const has=(n,s,...w)=>ok(n,w.every(x=>s.includes(x)),s);
const m=boot('pet'),B=s=>m.type('PRINT "'+'\r').length&&0;m.run();const CLR=()=>{m.wr;m.mem.fill(32,0x8000,0x83e8)};const t=(s,x)=>{CLR();return m.type(s,x)};
has('起動',m.text(),'### COMMODORE BASIC ###',' 31743 BYTES FREE','READY.');
has('計算',t('PRINT 1/3;SQR(2);SIN(1)\rPRINT 2^10;"A"+"B"\r'),' .333333333  1.41421356  .841470985',' 1024 AB');
has('プログラム',t('10 FOR I=1 TO 3:PRINT I;:NEXT\r20 PRINT:READ A$:PRINT A$\r30 DATA HI\rRUN\r'),' 1  2  3','HI');
has('エラー',t('FOO\r'),'?SYNTAX ERROR');
has('ディスク',t('SAVE "T1"\rNEW\rLIST\rLOAD "T1"\rLIST\r'),'10 FOR I=1 TO 3');has('一覧',t('CATALOG\r'),'DRIVE D1:','B T1');has('$',t('LOAD "$"\r'),'B T1');has('VERIFY',t('VERIFY "T1"\r'),'OK');has('H1',t('SAVE "H1:X"\rCATALOG "H1:"\r'),'DRIVE H1:','B X');has('ない名前',t('LOAD "NOPE"\r'),'FILE NOT FOUND','?LOAD ERROR');
has('カセットに書く',t('SAVE "TAPE",1\r'),'WRITING TAPE');m.cpu.cycles+=1e6;m.frame(m.cpu.cycles);has('カセットから読む',t('NEW\rLOAD "TAPE",1\rRUN\r'),'FOUND TAPE','HI');has('カセットの照合',t('VERIFY\r'),'OK');
{const c=Cassette,f=Float32Array.from(m.cass.toWav().subarray(44),x=>(x-128)/128);m.cass.set(c.fromSamples(f,44100,1e6));has('WAV 往復',t('NEW\rLOAD\rRUN\r'),'HI');
const d=m.cass.data.slice();let n=0,k=0;while(k<d.length&&n<11000)n+=1,k++;for(let j=0;j<40;j++)d[k+j*3]=400;m.cass.set(d);has('1 回目が壊れていても読める',t('NEW\rLOAD\rRUN\r'),'HI')}
has('文字ファイル',t('NEW\r10 OPEN 1,8,2,"DATA,S,W":PRINT#1,"L1":PRINT#1,"L2":CLOSE 1\r20 OPEN 1,8,2,"DATA":INPUT#1,A$,B$:PRINT A$;B$;ST:CLOSE1\rRUN\r'),'L1L2 64');
has('時計',t('TI$="123456":PRINT TI$\r'),'123456');
CLR();m.paste('NEW\r10 GOTO 10\rRUN\r');m.run(3e6);m.key(3);m.run();has('STOP',m.text(),'BREAK IN  10');
has('モニター',t('BYE\r300:A9 41 20 D2 FF 60\r300L\r'),'0302: 20 D2 FF  JSR $FFD2');has('実行',t('300R\r'),'A\n');has('ステップ',t('300SSS\r'),'0302: 20 D2 FF','S=');has('ブレーク',t('302K\r300R\r'),'A=41','0302: 20 D2 FF');has('続き',t('U\rG\r'),'A');has('戻る',t('Q\rPRINT 7*6\r'),'READY.',' 42');
has('SYS',t('SYS 768\r'),'A','READY.');
console.log(bad?bad+' 件失敗':'すべて成功');process.exitCode=bad?1:0;
