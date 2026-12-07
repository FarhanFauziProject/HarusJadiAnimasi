# Persebaya 1-3 Persib: status kerja (7 Des 2026)

## Sudah beres
- Fakta + referensi: `Kilas90menitupgrade/persebaya-persib/REFERENSI.md` (+ logo di `ref/`).
- Naskah + rencana 19 shot: `SCRIPT.md` (disetujui Farhan).
- VO Mangili (ElevenLabs v4, 1 take, 67,6 dtk): `voice/voice.mp3` + `voice/words.json` (waktu per kata).
- Dunia GBT terkunci (disetujui Farhan setelah ronde 4): `studio/src/videos/gbt/`, komposisi tes `GbtLook` (5 shot tes).
  - world.ts: lapangan, mangkuk 3 tingkat (superellipse), kerumunan tekstur, tribun tamu kosong, kursi VIP bertuliskan GELORA BUNG TOMO, fascia, atap tribun utama (+x), layar skor (utara), 4 tiang floodlight, papan iklan, gawang + jaring, bola, pohon.
  - cast.ts: PSY (Persebaya hijau), PSB (Persib putih aksen kuning), REF, kiper, Bonek kartu di baris depan (`fansHomeEnd`).
  - story.ts: PW/PL, SPOT, ballAt, kamera/DOF tes.

## Catatan dari ronde 4 (dibereskan saat storyboard)
- Tulisan VIP kebesaran (dari pinggir lapangan cuma kebaca sebagian): kecilkan font / perlebar run.
- Tanah luar stadion di shot udara hijau kusam (kabut + golden).
- Bayangan tribun di pinggir lapangan terlalu gelap.
- Seam tekstur kerumunan di indeks ring 0 (+x).

## Berikutnya: storyboard 19 shot
1. Salin `gbt` ke `src/videos/persib/`, komposisi `PersebayaPersib`, TOTAL = 67,6 dtk x 30 = 2028 f.
2. SHOTS/CAMS/DOF diatur ke `voice/words.json` (reaksi 0-3 f sebelum kata).
3. Set baru: bus + gerbang + papan "SUPORTER TAMU DILARANG MASUK", tunnel (lorong beton, neon, pintu hijau), ruang konferensi pers, papan klasemen (logo Persebaya/Persib/Persija).
4. Layar skor ikut skor per shot (0-0, 1-0, 1-1, 1-2, 1-3).
5. Render still satu per shot lewat AGEN (`studio/hja_job.json` -> komposisi + frame), kirim lembar storyboard ke Farhan.
6. Setelah disetujui: SFX/musik, subtitle besar pop-up di safe zone, CTA + logo Kilas90Menit, render final di laptop.

Render: selalu di laptop Farhan lewat AGEN (Kilas90menitupgrade `jobs/antrian.json`, job `hja`, langkah `stills`/`full`).
