// Apple II：原本にある Apple 用の構成（REALIO=4）を土台に、番地を ROM 用に変える
import {statements,ioError,GLUE_AT,DISKGLUE,TAPEGLUE} from '../lib.mjs';
export default{id:'apple2',name:'Apple II',
config:{REALIO:4,DISKO:1,NULCMD:0,GETCMD:1,LINLEN:40,BUFLEN:240,ROMLOC:0xd000,RAMLOC:0x0800,OUTCH:0xc100,CQINLN:0xfd6a},
equ:[['MONITR',0xff69,'モニターへ'],['SETNAM',0xc103,'ファイル名を渡す（A=長さ X,Y=番地）'],['DSAVE',0xc106,'ディスクへ書く'],['DLOAD',0xc109,'ディスクから読む'],['DCAT',0xc10c,'ファイル一覧'],['DERR',0xc10f,'エラーの説明を表示'],
['TWRITE',0xc112,'カセットへ書く'],['TREAD',0xc115,'カセットから読む'],['XLET',0xc118,'追加した文（グラフィックなど）を見分ける処理'],
['IOBEG',0x3c,'転送の先頭番地'],['IOEND',0x42,'転送の終わり+1'],['IOLIM',0x3e,'読み込みの上限ページ'],['MEMTOP',0xc000,'RAM の終わり']],
patches(patch,raw){
statements(patch,[['BYE','BYE']]);ioError(patch);
patch('予約語にない文','GLET:	JMP	LET		;MUST BE A LET','GLET:	JMP	XLET		;[RETRO-6502] MUST BE A LET');
patch('Ctrl-C の検査','	CMPI	^O203>\nSTOP:','	CMPI	3>		;[RETRO-6502] INCHR は最上位ビットを落とす\nSTOP:');
patch('命令待ちの印','MAIN:	JSR	INLIN		;GET A LINE FROM TERMINAL.',raw(`
MAIN    LDX #']'+$80    ;[RETRO-6502] 命令待ちの印
        JSR INLINX      ;GET A LINE FROM TERMINAL.`));
patch('1行入力の入口','	STX	CQPRMP\n','INLINX: STX	CQPRMP		;[RETRO-6502]\n');
patch('行の長さの比較','	BCS	GDBUFS		;NOT TOO MANY','	BCC	GDBUFS		;[RETRO-6502] 原本は BCS だが逆。NOT TOO MANY');
patch('入力の後は行の先頭','NOCHR:	LDAI	0\n','NOCHR:	LDAI	0\n	STA	TRMPOS		;[RETRO-6502] 入力の Enter で行の先頭に戻っている\n');
patch('OK を出さない','IFN REALIO-3,<\n	DT"OK">\n	ACRLF\n','');
patch('メモリの大きさを聞かない','	STX	TEMPPT		;SET UP STRING TEMPORARIES.\n','	STX	TEMPPT		;SET UP STRING TEMPORARIES.\n'+raw(`
;[RETRO-6502] メモリの大きさは決まっているので質問を飛ばす
        LDA #<MEMTOP
        LDY #>MEMTOP
        STA MEMSIZ
        STY MEMSIZ+1
        STA FRETOP
        STY FRETOP+1
        JMP ASKAGN`));
patch('負の番地','GETADR: LDA	FACSGN		;EXAMINE SIGN.\n	BMI	GOFUC		;FUNCTION CALL ERROR.',raw(`
GETADR  LDA FACSGN      ;EXAMINE SIGN.
        BPL *+5         ;[RETRO-6502] PEEK(-16384) のような書き方
        JMP GETNEG`));
patch('著者名の表示','	BEQ	TYPAUT>		;YES TYPE AUTHOR','	NOP>		;YES TYPE AUTHOR');
patch('起動の入口','	ORG	ROMLOC\n','	ORG	ROMLOC\n	JMP	INIT		;[RETRO-6502] D000R で起動\n');
patch('元の LOAD と SAVE を外す','IFE	REALIO-4,<\nSAVE:	SEC','IFE	1,<\nSAVE:	SEC');
patch('入出力',GLUE_AT,raw(DISKGLUE+TAPEGLUE+`
GETNEG  JSR AYINT
        LDA FACMO
        LDY FACMO+1
        STY POKER
        STA POKER+1
        RTS
;`)+GLUE_AT);
patch('起動メッセージ','IFE	REALIO-4,<DT"APPLE BASIC V1.1">','IFE	REALIO-4,<DT"RETRO-6502 BASIC V1.1">	;[RETRO-6502]');
}};
