// 機種の登録簿。機種を足すときは MACHINES に次の形で登録する（app.js は変えなくてよい）
//   id name clock          名前と CPU の速さ
//   files                  その機種を選んだときだけ読み込むファイル
//   screen                 {w,h,cssW,cssH} なら canvas に描く。なければ 文字端末 (M.term)
//   boots basic            起動の選択肢と、BASIC プログラムの置き場所
//   run(番地)              機械語を実行する手順 {boot, keys}
//   ramTop isRom romBase romNote   メモリの使い分け
//   samples basicSamples hint help 画面に出す内容
//   create(host) → M       {rd, wr, mem, reset(), loadRoms(), sym, cass, disk, frame(t), ready(), paste(文字列), key(コード)}
//     あれば使うもの       next と event(): 指定サイクルで呼ぶ / draw(Uint32Array) / keyEvent(e, 押した) / audio(周波数, 長さ)
const MACHINES={};
// PET 2001・Apple II・Atari 800 用に、小さな画面で見やすい色の作り方（ABGR）
const rgb=(r,g,b)=>(255<<24|b<<16|g<<8|r)>>>0;
// ---- 使い方の文で、機種をまたいで使う部分 ----
const HELP_MON=o=>`<table>
<tr><td>300 / 300.30F</td><td>番地の中身を見る / 範囲を見る</td></tr>
<tr><td>300:A9 00 20</td><td>書き込む。次の行を「:」で始めると続きに書きます</td></tr>
<tr><td>300R</td><td>実行。プログラムが RTS で終わればモニターに戻ります</td></tr>
<tr><td>300L / L</td><td>逆アセンブルを 20 行 / 続き</td></tr>
<tr><td>300S / S</td><td>1 命令だけ実行してレジスタと次の命令を表示 / 続き</td></tr>
<tr><td>300K / K</td><td>ブレークポイントを置く（4 つまで、RAM だけ）/ 一覧</td></tr>
<tr><td>300U / U</td><td>ブレークポイントを外す / 全部外す</td></tr>
<tr><td>G / X</td><td>止まった所から続ける / レジスタの表示</td></tr>
<tr><td>/CAT　/SAVE 名前 300.3FF</td><td>ファイル一覧 / 機械語を保存。名前は D2: や H1: も付けられます</td></tr>
<tr><td>/LOAD 名前　/RUN 名前　/DEL 名前</td><td>読み込む / 読み込んで実行 / 消す</td></tr>
${o||''}<tr><td>Q / ?</td><td>BASIC に戻る / 命令の一覧</td></tr>
</table>`;
