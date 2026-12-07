# HarusJadiAnimasi

Studio animasi gaya "karakter kartun 2D di dunia 3D" (gaya Ricks Clips), pakai three.js + Remotion.
Dirender di laptop sendiri.

## Asal
- Skill dan riset gaya: **Mr omi**, [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts) (MIT).
- Versi yang bisa langsung jalan: [TegsCode/cartoon-3d-short](https://github.com/TegsCode/cartoon-3d-short) (MIT). Penjelasannya ada di `README-TegsCode.md`.

## Pasang di laptop (Windows)
1. `powershell -ExecutionPolicy Bypass -File setup.ps1` untuk memasang Remotion dan mengunduh model 3D Kenney.
2. `powershell -ExecutionPolicy Bypass -File ambil-referensi.ps1` untuk mengambil frame dan lembar kontak referensi Ricks Clips (cuma tersimpan lokal).

## Isi penting
- `.claude/skills/cartoon-3d-short/SKILL.md`: skill-nya (otomatis dibaca Claude Code saat membuka repo ini).
- `references/STYLE_BIBLE.md` + `references/reports/`: angka hasil ukur gaya (warna, garis tinta, cahaya, blur, gerak kamera, tekstur, karakter).
- `studio/`: proyek Remotion, dengan contoh video jembatan di `studio/src/videos/bridge/`.

## Aturan repo
- Video, frame dan lembar kontak dari channel lain **tidak boleh di-push**. Folder `referensi/`, `references/frames/` dan `references/sheets/` sudah masuk `.gitignore`.
- Token/API key jangan pernah masuk repo (`.env` sudah di-ignore).
