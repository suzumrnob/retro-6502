// Apple II の通しテスト：node test/apple2.test.mjs
import {boot} from './harness.mjs';
let bad=0;const ok=(n,c,x)=>{console.log((c?'ok   ':'FAIL ')+n);if(!c){bad++;if(x!==undefined)console.log(x)}};const has=(n,s,...w)=>ok(n,w.every(x=>s.includes(x)),s);
const m=boot('apple2');m.run();const t=(s,x)=>{m.mem.fill(0xa0,0x400,0x800);return m.type(s,x)};
has('起動',m.text(),'RETRO-6502 II','*');
has('モニター',t('300:A9 C1 20 ED FD 60\r300L\r'),'0302: 20 ED FD  JSR $FDED');has('実行',t('300R\r'),'A9A');has('ステップ',t('300SS\r'),'0302: 20 ED FD','S=');has('ブレーク',t('302K\r300R\r'),'A=C1');has('続き',t('U\rG\r'),'A');
has('モニターのテープ',t('300.305W\r'),'*');m.cpu.cycles+=1e6;m.frame(m.cpu.cycles);t('300:0 0 0 0 0 0\r300.305T\r');has('読み戻し',t('300.305\r'),'A9 C1 20 ED FD 60');
{const d=m.cass.data.slice();d[d.length-40]=d[d.length-40]>400?250:510;d[d.length-39]=d[d.length-40];const k=m.cass.data;m.cass.set(d);has('検査でテープの誤りを見つける',t('300.305T\r'),'ERR');m.cass.set(new Uint16Array(0))}
has('BASIC',t('D000R\r'),'47103 BYTES FREE',']');has('計算',t('PRINT 1/3;" ";2^10\r'),' .333333333',' 1024');
has('ディスク',t('10 PRINT "FILE OK"\rSAVE "T1"\rNEW\rLOAD "T1"\rRUN\rCATALOG\r'),'FILE OK','B T1');has('カセット',t('SAVE\r'),']');m.cpu.cycles+=1e6;m.frame(m.cpu.cycles);has('カセットから',t('NEW\rLOAD\rRUN\r'),'FILE OK');
has('負の番地',t('PRINT PEEK(-868)\r'),' 76');has('エラー',t('FOO\r'),'?SN ERROR');has('INPUT',t('NEW\r10 INPUT "NAME";A$:PRINT "HI ";A$\rRUN\rBOB\r'),'NAME? BOB','HI BOB');
has('VTAB HTAB',t('HOME:VTAB 5:HTAB 9:PRINT "X"\r').split('\n')[4],'        X');
t('GR:COLOR=9:PLOT 3,4:HLIN 0,39 AT 10:VLIN 0,39 AT 7\r');ok('PLOT',(m.mem[0x400+0x100+3]&15)===9);ok('HLIN',(m.mem[0x680+39]&15)===9&&(m.mem[0x680]&15)===9);ok('VLIN',m.mem[0x400+7]===0x99);
t('HGR:HCOLOR=3:HPLOT 0,0 TO 279,159\r');ok('HPLOT',m.mem[0x2000]&1&&m.mem[0x2000+(7<<10)+(3<<7)+0x50+39]&0x40);has('範囲外',t('HPLOT 280,0\r'),'?FC ERROR');
t('TEXT:HOME\r');m.paste('NEW\r10 GOTO 10\rRUN\r');m.run(3e6);m.key(3);m.run();has('Ctrl-C',m.text(),'BREAK IN  10');
m.type('NEW\r10 GET A$:PRINT "<";A$;">"\rRUN\r');m.key(65);m.run();has('GET',m.text(),'<A>');has('BYE と Q',t('10 REM KEEP\rBYE\rQ\rLIST\r'),'*','10 REM KEEP');
console.log(bad?bad+' 件失敗':'すべて成功');process.exitCode=bad?1:0;
