// 機種ごとの追加部分のうち、共通に使えるもの
// 文の表と予約語表に、SAVE の後ろへ文を足す。list=[[予約語, 処理の名前], ...]（予約語は長いものを先に）
export function statements(patch,list){
patch('文の表に追加','IFN	REALIO-1,<\nIFN	REALIO-3,<\nIFN	REALIO-4,<\n	ADR(511)		;ADDRESS OF LOAD\n	ADR(511)>>>>		;ADDRESS OF SAVE',
list.map(([w,l],i)=>`	ADR(${l}-1)${i===list.length-1?'>':''}		;[RETRO-6502] ${w}`).join('\n'));
patch('予約語に追加','	DCI"SAVE"\n','	DCI"SAVE"\n'+list.map(([w])=>/\($/.test(w)?'':`	DCI"${w}"		;[RETRO-6502]\n`).join(''))}
export const ioError=patch=>patch('IO エラー','	DCE"UF"\n	ERRUF==Q>		;UNDEFINED FUNCTION.','	DCE"UF"\n	ERRUF==Q		;UNDEFINED FUNCTION.\n	DCE"IO"\n	ERRIO==Q>		;[RETRO-6502] INPUT/OUTPUT ERROR.');
export const GLUE_AT='PAGE\nSUBTTL	RUN,GOTO,GOSUB,RETURN.';
// SAVE / LOAD / CATALOG / BYE（DOS ROM を呼ぶ）
export const DISKGLUE=`;
; --- SAVE [名前] ：名前がなければカセット ---
SAVE    BEQ TSAVE
        JSR FILNAM
        JSR PRGRNG
        LDA #'B'
        JSR DSAVE
        BCS IOERR
        RTS
; --- LOAD [名前] ---
LOAD    BNE DLOADB
        JMP TLOAD
DLOADB  JSR FILNAM
        JSR PRGRNG
        LDA MEMSIZ+1
        STA IOLIM
        LDA #'B'
        JSR DLOAD
        BCS IOERR
LODEND  LDA IOEND
        STA VARTAB
        LDA IOEND+1
        STA VARTAB+1
        JSR RUNC        ;変数を消し
        JSR LNKPRG      ;行のつながりを直す
        JMP READY
; --- CATALOG [ドライブ] ---
CATLOG  BNE CATNAM
        LDA #0          ;省略時は D1:
        JSR SETNAM
        JMP CATDO
CATNAM  JSR FILNAM
CATDO   JSR DCAT
        BCS IOERR
        LDA #0
        STA TRMPOS
        RTS
; --- BYE ：モニターへ戻る。0R で BASIC に復帰 ---
BYE     BNE BYERTS
        JMP MONITR
BYERTS  RTS
IOERR   JSR DERR
IOERR2  LDX #ERRIO
        JMP ERROR
; 文字列の式を読んでファイル名として渡す
FILNAM  JSR FRMEVL
        JSR FRESTR
        LDX INDEX
        LDY INDEX+1
        JMP SETNAM
; 転送範囲 = プログラム全体
PRGRNG  LDA TXTTAB
        STA IOBEG
        LDA TXTTAB+1
        STA IOBEG+1
        LDA VARTAB
        STA IOEND
        LDA VARTAB+1
        STA IOEND+1
        RTS
`;
// カセット（TWRITE / TREAD を呼ぶ）
export const TAPEGLUE=`; カセット：長さ 2 バイトの記録と、プログラム本体の記録を続けて書く
TSAVE   SEC
        LDA VARTAB
        SBC TXTTAB
        STA LINNUM
        LDA VARTAB+1
        SBC TXTTAB+1
        STA LINNUM+1
        JSR LENRNG
        LDX #24         ;先頭の音は約 4 秒
        JSR TWRITE
        JSR PRGRNG
        LDX #12         ;約 2 秒
        JMP TWRITE
TLOAD   JSR LENRNG
        JSR TREAD
        BCS IOERR2
        LDA TXTTAB
        STA IOBEG
        ADC LINNUM      ;TREAD は C=0 で戻る
        STA IOEND
        LDA TXTTAB+1
        STA IOBEG+1
        ADC LINNUM+1
        STA IOEND+1
        BCS IOERR2      ;長さがおかしい
        CMP MEMSIZ+1
        BCS IOERR2
        JSR TREAD
        BCS TLBAD
        JMP LODEND
TLBAD   JSR SCRTCH      ;途中で失敗したら NEW の状態にする
        JMP IOERR2
LENRNG  LDA #LINNUM
        STA IOBEG
        LDA #LINNUM+2
        STA IOEND
        LDA #0
        STA IOBEG+1
        STA IOEND+1
        RTS
;`;
