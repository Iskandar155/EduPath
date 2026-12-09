# EduPath: laporan sambungan katalog

Laporan disediakan pada 8 November 2026. Nama folder dikekalkan mengikut permulaan kerja; masa sebenar setiap pemeriksaan direkodkan dalam fail JSON. **Import dan pembaikan aplikasi telah dilaksanakan. Katalog belum lengkap sepenuhnya kerana masih ada bukti rasmi yang tidak dapat diperoleh atau dipadankan.**

## Perubahan MySQL sebenar

- 91 nilai kampus: 68 pengisian pada penawaran sedia ada dan 23 penawaran kampus baharu.
- 69 nilai tempoh: 66 pada penawaran sedia ada dan 3 pada penawaran baharu.
- 982 rekod syarat baharu: 942 pada penawaran sedia ada, 40 pada penawaran diploma separuh masa baharu.
- 13 kod rasmi UPSI dilengkapkan berdasarkan kod PDF, nama ijazah, fakulti dan pautan program sedia ada.
- 115 program yang sebelumnya kekurangan sekurang-kurangnya satu medan kini mempunyai kampus, tempoh dan sekurang-kurangnya satu rekod syarat khusus. Ini **bukan** pengesahan bahawa semua syarat bagi setiap sesi/mod sudah lengkap.
- 429 rekod syarat lama bagi empat universiti dikekalkan tanpa perubahan; skrip import turut membandingkan semua syarat lama termasuk penyedia lain.
- Tiada perubahan skema, migrasi, seed, pemadaman, arkib baharu atau penulisan ganti rekod pelajar. ID 22 dan 24 sudah diarkibkan sebelum kerja ini dan kekal begitu.
- Semua akaun, keputusan akademik, penilaian, sejarah, cadangan, laporan dan favorites mempunyai fingerprint yang sama sebelum/selepas import.

Import utama dibuat dalam satu transaksi selepas backup dan ujian rollback. Ulangan import menghasilkan sifar rekod baharu. Semakan sumber kemudian melengkapkan syarat PNGK 2.00 yang tertinggal pada **dua rekod STPM BGS yang baru dicipta oleh import ini sahaja**; preview pembetulan dan log versi tersedia. Tiada syarat sebelum kerja ini diubah.

## Kiraan akhir: semua 466 rekod asal

| Universiti | Program | Tiada kampus | Tiada tempoh | Tiada syarat khusus |
|---|---:|---:|---:|---:|
| UiTM | 259 | 239 | 233 | 247 |
| UPSI | 67 | 3 | 1 | 4 |
| UTHM | 65 | 3 | 0 | 4 |
| UTM | 75 | 6 | 0 | 1 |

Kiraan ini ialah **ketersediaan pada peringkat program**: sekurang-kurangnya satu penawaran mempunyai maklumat tersebut. Ia bukan jaminan semua kampus/mod/sesi mempunyai data. Syarat am sahaja tidak dikira sebagai syarat khusus lengkap. Tempoh warisan yang sudah tersimpan tidak ditulis ganti atau dianggap disahkan semula.

Untuk katalog pelajar sahaja: 464 program kelihatan; UiTM 258 (238/233/246 medan kosong), UPSI 67 (3/1/4), UTHM 64 (2/0/3), UTM 75 (6/0/1). Dua rekod arkib dikecualikan daripada API pelajar. Tiada program dipadam semata-mata kerana syaratnya belum ditemukan.

264 rekod, termasuk dua rekod arkib, masih mempunyai sekurang-kurangnya satu medan kosong; 262 daripadanya boleh dilihat pelajar. Ini **bukan** dakwaan universiti tidak mempunyai maklumat itu: sebahagiannya belum boleh dicapai dari persekitaran ini. Senarai tepat ID, nama, medan kosong, URL bukti dan sebab setiap rekod ada dalam [remaining.json](C:/laragon/www/EduPath/docs/bulk-completion-2026-11-07/remaining.json). Jurang setiap penawaran/mod disenaraikan dalam [audit.json](C:/laragon/www/EduPath/docs/bulk-completion-2026-11-07/audit.json).

## Baki bukti yang diperlukan

- **UiTM — B (sumber tidak boleh dicapai):** 233 semakan pautan PDF program/taburan gagal dimuat turun. Origin UiTM mengalami timeout; beberapa pautan lama Google Drive memerlukan akses. Halaman berindeks yang masih boleh dibaca digunakan hanya untuk fakta yang benar-benar tersedia, bukan keseluruhan PDF yang gagal dimuat turun. Semakan semula e-Syarat/AC120 masih tidak menghasilkan PDF yang boleh dibaca. Muat naik buku syarat dan taburan kampus UiTM yang rasmi untuk melengkapkan baki ini.
- **UPSI — C:** ID 19, 20, 21 ialah rekod lama tanpa padanan kod/award yang pasti. ID 288 (Teknologi Reka Bentuk Berbantukan Komputer) mempunyai rujukan fakulti, tetapi tempoh dan syarat award yang tepat belum ditemui dalam set PDF semasa. Jangan menggantikannya dengan program komputer lain.
- **UTHM — D/F:** ID 332 IoT masih tiada bukti kampus dan syarat khusus; pautan syarat pada halaman study tersalah menuju Kejuruteraan Elektronik. ID 341 Pengurusan Teknologi (Furniture Design and Manufacturing) berbeza daripada program Technology in Furniture; jangan salin syarat program lain. ID 361 Software Engineering mempunyai tempoh/fakulti, tetapi pautan study mengandungi kandungan Civil Engineering yang tidak boleh digunakan. ID 22 ialah pendua yang sudah diarkibkan.
- **UTM — C/D:** ID 23 TESL lama belum mempunyai padanan award yang pasti. Kampus bagi diploma ID 387 Architecture, 388 Quantity Surveying, 394 Electronic Engineering, 395 Chemical Engineering dan 397 Urban and Regional Planning belum didukung sumber yang diperoleh. Alamat pejabat SPACE tidak dianggap bukti kampus pengajaran.
- Tempoh/syarat sepenuh masa tidak disalin ke penawaran separuh masa. Penawaran yang tiada maklumat sendiri boleh menunjukkan rujukan penawaran berkaitan dengan label mod/sesi/kampus yang jelas.

Kod A-F tersedia dalam format audit; hanya sebab yang berkenaan digunakan. Tiada rekod dibiarkan kosong kerana status paparan/pengambilan belum diluluskan.

## Sumber dan pemadanan

- [Buku syarat UTM 2026/2027](https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf): teks laluan, sel dikongsi dan halaman sambungan. Salah cetak kod AI pada halaman 141–143 dipisahkan daripada Industrial Design menggunakan senarai kod pada halaman 15.
- [Portal kemasukan UPSI](https://kemasukan.upsi.edu.my/?page_id=1121): sepuluh PDF fakulti Jun 2026, serta rujukan diploma. Geometri jadual diperbetulkan supaya kotak teks hitam tidak tersalah dianggap sempadan lajur syarat.
- [Senarai kampus rasmi UPSI](https://www.upsi.edu.my/kampus-kami/?lang=ms): padanan fakulti kepada kampus pengajaran, bukan alamat ibu pejabat secara automatik.
- [UTHM](https://ppa.uthm.edu.my/index.php/kemasukan/warganegara/senarai-dan-syarat-program): buku rasmi dan halaman/brosur khusus program; syarat lama dikekalkan.
- [SPACE UTM](https://space.utm.my/): Foundation, BBA, BGS serta brosur diploma separuh masa. Kampus KL/JB disimpan sebagai penawaran berasingan.
- UiTM: rujukan AS124 Appendix I dan halaman AC120 digunakan melalui petikan berindeks yang dapat dibaca. Hash petikan dilabel sebagai **hash snapshot ekstraksi, bukan hash PDF asal**.
- 34 halaman tanpa teks yang dikenal pasti dalam buku pengurusan akademik UPSI diperiksa secara visual: halaman pemisah, pekeliling/proses kelulusan program, senarai edaran dan borang penilai luar, bukan jadual syarat bagi program yang masih kosong.

URL lengkap, fail sumber, hash, halaman dan pemetaan PDF → programme → offering → route berada dalam [bulk-preview.json](C:/laragon/www/EduPath/docs/bulk-completion-2026-11-07/bulk-preview.json). Petikan sumber disimpan dalam MySQL; React tidak mengandungi fakta kampus/syarat hardcoded. Teks AND/OR dan laluan alternatif dipelihara. Teks rujukan yang belum mempunyai peraturan kelayakan berstruktur tidak dianggap keputusan kelayakan automatik.

## Pembaikan aplikasi

1. Kampus, tempoh dan syarat penawaran berkaitan kini mempunyai konteks mod pengajian. Tempoh separuh masa tidak disamakan dengan sepenuh masa.
2. Rekod yang hanya mempunyai syarat am tidak lagi menyembunyikan syarat khusus daripada penawaran berkaitan. Rujukan ini tidak digabungkan secara senyap ke input kelayakan penawaran terpilih.
3. Kod status dalaman dalam nota lama dipaparkan sebagai penjelasan yang boleh dibaca; maklumat pertentangan syarat tidak dibuang.
4. Ditemui ralat sebenar MySQL **1038: Out of sort memory** selepas snapshot cadangan menjadi lebih besar. Puncanya ialah `ORDER BY` pada bacaan penuh rekod yang mengandungi JSON besar. Bacaan terkini/sejarah kini menyusun ID dahulu, kemudian mengambil snapshot melalui ID tanpa filesort JSON. Penapis pemilikan dikekalkan dalam kedua-dua query; susunan createdAt/id dikekalkan. Tiada perubahan MySQL global atau skema.
5. Ujian import syarat dahulu menganggap laluan OTHER program UTM masih kosong. Selepas data lengkap, andaian itu tidak sah. Ujian kini menggunakan penawaran sementara tersendiri dalam transaksi rollback, bukan jurang katalog sebenar.

## Keputusan ujian

| Semakan | Keputusan |
|---|---|
| Unit/regression | 108 lulus |
| Integrasi MySQL/Express | 1,079 semakan HTTP lulus; classifier, bcrypt, ownership, PDF dan uploads turut diuji |
| Transaksi ujian | Semua fixture rollback; fingerprint seluruh DB sama selepas sambungan semula |
| Import | Rollback lulus; import sebenar lulus; ulangan idempotent, sifar pendua |
| Keseluruhan katalog | 466 program diperiksa; 605 penawaran API list/detail dibandingkan dengan Prisma |
| React | 1,210 render BM/EN; empat medan, teks syarat dan pemetaan data diperiksa |
| Browser sebenar | 30 kes pada lebar 360/768/1440; tiada runtime error atau overflow mendatar |
| Roadmap sedia ada | 64 kad dibandingkan dengan API semasa, tanpa mengubah sejarah |
| Production build | Lulus; amaran bundle JavaScript melebihi 500 kB masih ada |
| Prisma/MySQL | Semua model/jadual/kolum dan sambungan semula lulus melalui `npm run db:check` |
| Empat URL tempatan | HTTP 200; frontend React, bukan Laravel |

Laporan terperinci: [verification.json](C:/laragon/www/EduPath/docs/bulk-completion-2026-11-07/verification.json), [browser-verification.json](C:/laragon/www/EduPath/docs/bulk-completion-2026-11-07/browser-verification.json). Ujian integrasi awal gagal kerana ralat sort-memory dan andaian fixture lama; keputusan lulus di atas ialah selepas kedua-duanya dibaiki. Tiada dakwaan bahawa lulus ujian bermakna katalog sudah lengkap.

## Fail kod ditambah atau diubah

Semua laluan berikut relatif kepada `C:/laragon/www/EduPath`:

- Aplikasi: `server/recommendationQueries.js` (baharu), `server/index.js`, `server/academicResults.js`, `server/assessmentRoutes.js`, `server/courseCampuses.js`, `src/StudentProgrammeView.jsx`.
- Import: `scripts/bulk-catalogue-discovery.js`, `scripts/extract-bulk-official.py`, `scripts/structure-bulk-requirements.py`, `scripts/collect-uitm-bulk-sources.js`, `scripts/collect-bulk-additional.js`, `scripts/prepare-bulk-completion.js`, `scripts/apply-catalogue-enrichment.js`, `scripts/correct-bulk-bgs-cgpa.js`, `scripts/review-image-only-pages.py`.
- Pengujian: `scripts/audit-bulk-completion.js`, `scripts/test-bulk-browser.js`, `scripts/test-integration.js`, `scripts/requirements-integration-cases.js`, `tests/node/studentProgramme.test.js`, `tests/node/bulkCompletion.test.js`, `tests/node/recommendationQueries.test.js`.
- Bukti/hasil: `docs/bulk-completion-2026-11-07/*`, `docs/catalogue-cleanup/bulk-2026-11-07-{rollback-result,result,idempotency-result}.json`, cache ekstraksi di `tmp/bulk-completion-2026-11-07`, dan output build `dist`.

Backup sebelum import berada di luar webroot:
`C:/Users/user/AppData/Local/EduPath/backups/edupath-2026-11-07T05-35-53-270Z.sql`.
Saiz 4,550,095 bait; SHA-256 `d3f3db67513ea3f3665bdb631de95b85585d3e9870ccd62b4d35913b9c4ad315`. Backup disahkan mempunyai penanda tamat dump; pemulihan backup tidak diuji pada DB pengguna.

## Arahan yang digunakan

```powershell
node scripts/prepare-bulk-completion.js
node scripts/backup-database.js
node scripts/apply-catalogue-enrichment.js --preview=docs/bulk-completion-2026-11-07/bulk-preview.json --apply=61489b6cc9078fb27022b904c13210e8821c10d479b445a4bb3454fa7e88843d --backup=C:/Users/user/AppData/Local/EduPath/backups/edupath-2026-11-07T05-35-53-270Z.sql.receipt.json --result-prefix=bulk-2026-11-07 --rollback
node scripts/apply-catalogue-enrichment.js --preview=docs/bulk-completion-2026-11-07/bulk-preview.json --apply=61489b6cc9078fb27022b904c13210e8821c10d479b445a4bb3454fa7e88843d --backup=C:/Users/user/AppData/Local/EduPath/backups/edupath-2026-11-07T05-35-53-270Z.sql.receipt.json --result-prefix=bulk-2026-11-07
node scripts/correct-bulk-bgs-cgpa.js --apply --backup=C:/Users/user/AppData/Local/EduPath/backups/edupath-2026-11-07T05-35-53-270Z.sql.receipt.json
node scripts/audit-bulk-completion.js
npm test
npm run test:integration
npm run build
npm run db:check
$env:EDUPATH_PLAYWRIGHT_MODULE='C:/Users/user/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright/index.mjs'
node scripts/test-bulk-browser.js
```

Import dan pembetulan sudah dilaksanakan; **jangan jana semula preview sebagai langkah startup**. Backup lama akan ditolak selepas had kesegaran. Perintah audit/test tidak memerlukan mengimport semula data.

Untuk menjalankan aplikasi selepas komputer dihidupkan:

```powershell
cd C:\laragon\www\EduPath
npm run dev
```

Hidupkan MySQL dan Nginx dalam Laragon terlebih dahulu. Jalankan `npm run dev` sekali sahaja; jangan buka proses kedua jika port 5173/4000 sudah digunakan. Proses sedia ada digunakan semasa pengesahan, bukan dimatikan/digandakan.

URL: [EduPath](http://edupath.test:8080), [frontend terus](http://localhost:5173), [API health](http://localhost:4000/api/health), [proxy health](http://edupath.test:8080/api/health). Tiada langkah Windows Administrator baharu diperlukan oleh perubahan ini.
