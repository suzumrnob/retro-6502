// Atari 800：16KB カートリッジ ($8000-$BFFF) に入れる
import {statements,ioError,GLUE_AT,DISKGLUE} from '../lib.mjs';
export default{id:'atari',name:'Atari 800',
config:{REALIO:6,DISKO:1,NULCMD:0,GETCMD:1,ROMSW:1,RORSW:1,LINLEN:37,BUFLEN:120,BUFPAG:5,BUF:0x500,STKEND:511,ROMLOC:0x8000,RAMLOC:0x0700},
equ:[['BRKKEY',0x11,'BREAK キー (0=押された)'],['ICPTL',0x346,'E: の 1 文字出力（番地-1）'],['KGET',0xe424,'K: の 1 文字入力（番地-1）'],['CIOV',0xe456,'OS の入出力'],
['MONITR',0xb80c,'モニターへ'],['SETNAM',0xb80f,'ファイル名を渡す（A=長さ X,Y=番地）'],['DSAVE',0xb812,'ディスクへ書く'],['DLOAD',0xb815,'ディスクから読む'],['DCAT',0xb818,'ファイル一覧'],['DERR',0xb81b,'エラーの説明を表示'],['XLET',0xb81e,'追加した文を見分ける処理'],
['TSAVE',0xb821,'カセットへ'],['TLOAD',0xb824,'カセットから'],
['IOBEG',0x43,'転送の先頭番地'],['IOEND',0x45,'転送の終わり+1'],['IOLIM',0x47,'読み込みの上限ページ'],['EATCR',0x4a0,'次の改行を省く印'],['SAVX',0x4a1,'X の保存'],['SAVY',0x4a2,'Y の保存'],['MEMTOP',0x6000,'BASIC が使う RAM の終わり（上は画面用）']],
patches(patch,raw){
statements(patch,[['BYE','BYE']]);ioError(patch);
patch('起動用の変数の場所','	ORG	0		;START OFF AT LOCATION ZERO.','	ORG	1152		;[RETRO-6502] $0480。ゼロページの前半は OS が使う');
patch('ゼロページ','IFE	REALIO-4,<ORG	80>	;ROOM FOR APPLE PAGE 0 STUFF.','	ORG	128		;[RETRO-6502] $80-$FF を使う');
patch('予約語にない文','GLET:	JMP	LET		;MUST BE A LET','GLET:	JMP	XLET		;[RETRO-6502] MUST BE A LET');
patch('予約語で始まる追加の文（POSITION）','SNERRX: CMPI	GOTK-ENDTK\n	BNE	SNERR1','SNERRX: CMPI	GOTK-ENDTK\n	BNE	GLET		;[RETRO-6502]');
patch('エラーの 2 文字目','	LDA	ERRTAB+1,X,	;GET SECOND CHR.\n','	LDA	ERRTAB+1,X,	;GET SECOND CHR.\n	ANDI	127		;[RETRO-6502] 最上位ビットが立つと反転文字になる\n');
patch('1文字入力','IFE	REALIO-1,<\n	JSR	^O17132>	;1E5A FOR MOS TECH.\n','	JSR	INCHRE		;[RETRO-6502] READ FROM THE SCREEN EDITOR.\n');
// 1 行の訂正は画面エディタがするので、@ と _ はふつうの文字にする
patch('@ はふつうの文字','	CMPI	"@"		;LINE DELETE?','	CMPI	127		;[RETRO-6502] LINE DELETE?');
patch('_ はふつうの文字','	CMPI	"_"		;CHARACTER DELETE?','	CMPI	127		;[RETRO-6502] CHARACTER DELETE?');
patch('BREAK の検査','STOP:	BCS	STOPC		;MAKE [C]',raw(`
; [RETRO-6502] BREAK キーが押されていたら STOP へ流れ込む
ISCNTC  LDA BRKKEY
        BNE ISCRTS
        DEC BRKKEY
        LDA #0
        CMP #0`)+'STOP:	BCS	STOPC		;MAKE [C]');
patch('入出力',GLUE_AT,raw(`
;
; ===== RETRO-6502 の入出力（オリジナル） =====
OUTCH   CMP #10         ;改行は CR だけで行う
        BEQ OUTCHX
        PHA
        STX SAVX
        STY SAVY
        CMP #13
        BNE OUTCH1
        LDA EATCR       ;入力の Enter で改行済みなら省く
        BNE OUTCH2
        LDA #$9B
OUTCH1  JSR EPUT
OUTCH2  LDA #0
        STA EATCR
        LDX SAVX
        LDY SAVY
        PLA
OUTCHX  RTS
EPUT    TAY             ;E: の出力処理を直接呼ぶ
        LDA ICPTL+1
        PHA
        LDA ICPTL
        PHA
        TYA
        LDX #0
        LDY #$92
        RTS
INCHRE  STX SAVX        ;画面エディタから 1 文字
        STY SAVY
        LDX #0
        LDA #7
        STA $0342
        LDA #0
        STA $0348
        STA $0349
        JSR CIOV
        CPY #$80        ;BREAK なら空の行にする
        BEQ INCHBR
        CMP #$9B
        BNE INCHRX
INCHBR  LDA #1
        STA EATCR
        LDA #13
INCHRX  LDX SAVX
        LDY SAVY
        RTS
CZGETL  STX SAVX        ;キー 1 文字（GET 文用）
        STY SAVY
        LDA #4
        STA $2A
        JSR KREAD
        LDX SAVX
        CPY #$80
        BEQ GETBRK
        LDY SAVY
        CMP #$9B
        BNE OUTCHX
        LDA #13
        RTS
KREAD   LDA KGET+1
        PHA
        LDA KGET
        PHA
        RTS
GETBRK  PLA             ;戻り番地 2 つを捨てて BREAK にする
        PLA
        PLA
        PLA
        LDA #$80
        STA BRKKEY
        SEC
        JMP STPEND
`+DISKGLUE.replace('SAVE    BEQ TSAVE','SAVE    BNE SAVED\n        JMP TSAVE\nSAVED'))+GLUE_AT);
patch('遠くなった分岐','NONONO: BNE	FCERR','NONONO: JNE	FCERR');
patch('メモリの大きさを聞かない','	STX	TEMPPT		;SET UP STRING TEMPORARIES.\n','	STX	TEMPPT		;SET UP STRING TEMPORARIES.\n'+raw(`
;[RETRO-6502] メモリの大きさは決まっているので質問を飛ばす
        LDA #<MEMTOP
        LDY #>MEMTOP
        STA MEMSIZ
        STY MEMSIZ+1
        STA FRETOP
        STY FRETOP+1
        JMP ASKAGN`));
patch('著者名の表示','	BEQ	TYPAUT>		;YES TYPE AUTHOR','	NOP>		;YES TYPE AUTHOR');
patch('起動メッセージ','IFE	REALIO-5,<DT"STM BASIC V1.1">','IFE	REALIO-6,<DT"RETRO-6502 BASIC V1.1">	;[RETRO-6502]');
patch('起動の入口','	ORG	ROMLOC\n','	ORG	ROMLOC\n	JMP	INIT		;[RETRO-6502] 起動\n');
}};
