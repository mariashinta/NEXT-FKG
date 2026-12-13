# Status nilai dan kehadiran dosen: keputusan

Tanggal: 2026-12-13

| # | Pertanyaan | Keputusan | Alasan |
|---|------------|-----------|--------|
| Q1 | Status nilai berlaku pada tingkat apa? | Satu status per kelas. | Admin meninjau nilai satu kelas sekaligus. |
| Q2 | Kapan status Final berlaku? | Admin memilih status secara manual dan nilai tetap bisa diedit. | Status berfungsi sebagai penanda administrasi. |
| Q3 | Apakah ketiga status boleh dipilih kapan saja? | Belum Input, Sementara, dan Final bebas dipilih, termasuk saat nilai baru terisi sebagian. | Status dan isian nilai merupakan dua hal yang diatur terpisah. |
| Q4 | Bagaimana kehadiran dihitung jika mata kuliah ada di beberapa kelas? | Jumlah hadir dicatat masing-masing kelas. | Tiap kelas memiliki penugasan dan daftar hadir sendiri. |
| Q5–Q6 | Apa acuan hasil cetak? | Ikuti PDF fakultas `DAFTAR HADIR DOSEN _ Jaringan Keras Gigi I_Konser.pdf`. | Formulir resmi sudah tersedia di Downloads dan memuat dua halaman A4 lanskap. |
| Q7 | Bagaimana unggahan scan berikutnya disimpan? | Pertahankan riwayat semua scan per kelas. | Admin bisa mencocokkan beberapa lampiran. |
| Q8 | Apa arti jumlah hadir? | Bilangan akumulasi yang dimasukkan admin per dosen, lalu dicocokkan dengan scan. | Lampiran menjadi bukti validasi manual. |
| Q9–Q10 | Di mana ketiga aksi tersedia? | Manajemen Kelas → Penugasan Dosen. | Admin mengerjakan cetak, rekap, dan unggah dalam konteks kelas yang sama. |
| Q11 | Apakah scan wajib tersedia sebelum jumlah disimpan? | Jumlah boleh disimpan lebih dulu. | Scan dapat disusulkan. |
| Q12 | Bagaimana pratinjau dan unggah ditampilkan? | Gabungkan dalam satu kartu. Buka pratinjau formulir dan scan dalam pop-up. | Admin bisa melihat aksi terkait di satu tempat tanpa halaman panjang. |
| Q13 | Apakah status nilai berlaku per kelas atau per nilai mahasiswa? | Status ditetapkan per baris nilai mahasiswa. Keputusan Q1 diganti. | Setiap nilai dapat berada pada tahap yang berbeda. |
| Q14 | Di mana pratinjau dan cetak berada? | Pratinjau dan Cetak tersedia pada setiap berkas scan yang diunggah. Keputusan Q12 tentang pratinjau template diganti. | Admin memilih berkas yang ingin dilihat atau dicetak. |
| Q15 | Di mana tombol Unggah scan ditempatkan? | Di samping input berkas pada desktop dan ponsel. Keterangan format dan ukuran berada di bawah input. | Admin dapat memilih dan mengunggah scan dari baris yang sama. |

Tampilan serta perilaku yang berlaku tercatat di [Spesifikasi UI/UX](../design/UI_UX_SPECIFICATION.md#status-nilai-mahasiswa) dan [FE-S6-13](../task-breakdown/sprint-6.md#tindak-lanjut-operasional).

## Asumsi prototipe

Jumlah hadir menerima bilangan bulat mulai dari 0, termasuk angka di atas 16 untuk pertemuan tambahan. Kolom kosong berarti belum dicatat. Data contoh tersimpan di browser pengguna untuk meninjau alur prototipe.
