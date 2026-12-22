// Apple I
import {statements,ioError,GLUE_AT,DISKGLUE,TAPEGLUE} from '../lib.mjs';
export default{id:'apple1',name:'Apple I',
// REALIO=6 は原本にない番号。RETRO-6502 用に新しく割り当てた
config:{REALIO:6,DISKO:1,NULCMD:0,GETCMD:1,ROMSW:1,RORSW:1,LINLEN:39,BUFLEN:120,BUFPAG:2,BUF:512,STKEND:507,ROMLOC:0xd400,RAMLOC:0x0400},
equ:[['ECHO',0xffef,'1文字表示（A の最上位ビットを立てて呼ぶ）'],['KBD',0xd010,'キーボード データ'],['KBDCR',0xd011,'キーボード 状態（最上位ビット=入力あり）'],
['MONITR',0xff1a,'モニターへ戻る'],['TWRITE',0xc1fa,'カセットへ書く'],['TREAD',0xc1fd,'カセットから読む'],
['SETNAM',0xc803,'ファイル名を渡す（A=長さ X,Y=番地）'],['DSAVE',0xc806,'ディスクへ書く'],['DLOAD',0xc809,'ディスクから読む'],['DCAT',0xc80c,'ファイル一覧'],['DERR',0xc80f,'エラーの説明を表示'],
['IOBEG',0x24,'転送の先頭番地（2 バイト）'],['IOEND',0x26,'転送の終わり+1（2 バイト）'],['IOLIM',0x28,'読み込みの上限ページ'],['TYPCNT',0x18,'先行入力の文字数'],['TYPBUF',0x19,'先行入力（11 文字）']],
patches(patch,raw){
statements(patch,[['CATALOG','CATLOG'],['BYE','BYE']]);ioError(patch);
patch('1文字入力','IFE	REALIO-1,<\n	JSR	^O17132>	;1E5A FOR MOS TECH.\n','	JSR	INCHRE		;[RETRO-6502] READ AND ECHO.\n');
patch('Ctrl-C の検査','STOP:	BCS	STOPC		;MAKE [C]',raw(`
; [RETRO-6502] キーが押されていて、それが Ctrl-C なら STOP へ流れ込む
ISCNTC  LDA KBDCR
        BPL ISCRTS
        LDA KBD
        AND #$7F
        CMP #3
        BEQ CTRLC
        LDX TYPCNT      ;ほかのキーは先行入力として 11 文字までためる
        CPX #11
        BCS ISCRTS
        STA TYPBUF,X
        INC TYPCNT
        RTS
CTRLC   LDA #0
        STA TYPCNT
        CMP #0          ;C=1 Z=1 にする`)+'STOP:	BCS	STOPC		;MAKE [C]');
patch('入出力',GLUE_AT,raw(`
;
; ===== RETRO-6502 の入出力（オリジナル。ここだけが機種に依存する） =====
;
; --- 端末 ---
OUTCH   CMP #10         ;改行は CR だけで行う
        BEQ OUTCHX
        PHA
        ORA #$80
        JSR ECHO
        PLA
OUTCHX  RTS
;GET 文用の1文字入力。Ctrl-C なら戻り番地 2 つを捨てて BREAK にする
CZGETL  JSR RDCHR
        CMP #3
        BNE OUTCHX
        PLA
        PLA
        PLA
        PLA
        SEC
        JMP STPEND
RDCHR   LDA TYPCNT      ;1文字入力（表示なし）。先行入力があればそれから
        BNE RDTYP
RDCHR1  LDA KBDCR
        BPL RDCHR1
        LDA KBD
        AND #$7F
        RTS
RDTYP   DEC TYPCNT
        LDA TYPBUF
        PHA
        TXA
        PHA
        LDX #0          ;前に詰める
RDTYP1  LDA TYPBUF+1,X
        STA TYPBUF,X
        INX
        CPX #10
        BNE RDTYP1
        PLA
        TAX
        PLA
        RTS
; --- D400R の行き先 ---
COLD    LDA #0
        STA TYPCNT
        JMP INIT
INCHRE  JSR RDCHR      ;1文字入力（表示あり）
        CMP #32
        BCC OUTCHX
        BCS OUTCH
`+DISKGLUE+TAPEGLUE)+GLUE_AT);
patch('起動メッセージ','IFE	REALIO-5,<DT"STM BASIC V1.1">','IFE	REALIO-6,<DT"RETRO-6502 BASIC V1.1">	;[RETRO-6502]');
patch('起動の入口','	ORG	ROMLOC\n','	ORG	ROMLOC\n	JMP	COLD		;[RETRO-6502] D400R で起動\n');
patch('ゼロページの空き','IFE	REALIO-4,<ORG	80>	;ROOM FOR APPLE PAGE 0 STUFF.','	ORG	80		;[RETRO-6502] $24-$4F はモニターと DOS が使う');
}};
