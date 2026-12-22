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
