// PET 2001：原本にある Commodore 用の構成（REALIO=3）をそのまま使う。
// 番地も予約語の番号も実機の BASIC 2 と同じになる。入出力は KERNAL (machine-pet.js) が受け持つ
export default{id:'pet',name:'PET 2001',config:{REALIO:3,LNGERR:1},
equ:[['XLET',0xb009,'CATALOG と BYE を見分ける処理（B000 の ROM）']],
patches(patch,raw){
// 予約語表は 256 バイトまでで満杯。CATALOG と BYE は、代入文に進むところで別 ROM に寄り道して見分ける
patch('CATALOG と BYE','GLET:	JMP	LET		;MUST BE A LET','GLET:	JMP	XLET		;[RETRO-6502] MUST BE A LET');
}};
