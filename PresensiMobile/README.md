# hadir. — Presensi Karyawan

Aplikasi Expo SDK 58 / React Native yang terhubung ke API Laravel pada root repository. Data akun, presensi, dan pengajuan berasal dari database.

Akun yang mendaftar mandiri melalui web `/register` harus disetujui admin terlebih dahulu di **Pengguna → Validasi & Verifikasi**. Login mobile menampilkan pesan menunggu verifikasi atau pendaftaran ditolak sesuai status server. Akun lama dan akun yang dibuat admin tetap dapat login seperti biasa. Komponen yang memuat data menampilkan skeleton; daftar yang sudah dimuat tetap terlihat saat mengambil halaman tambahan. Skeleton berhenti ketika permintaan selesai atau gagal dan mengikuti pengaturan pengurangan gerakan perangkat.

## Push notification Android

Pengumuman dibuat admin melalui `/admin/announcements` pada web Laravel. Jadwal menggunakan WIB. Di mobile, tombol Semua pada panel Pengumuman membuka seluruh pengumuman yang sudah tayang. Lonceng membuka notifikasi pribadi, mendukung detail dan tandai semua dibaca. Status dibaca disimpan di server. Kotak notifikasi tetap berfungsi pada web atau Expo Go; push Android memerlukan development/preview/production build dengan kredensial Firebase.

Dependensi `expo-notifications` dan config plugin sudah ditambahkan. Untuk mengaktifkan push:

1. Daftarkan aplikasi Android pada Firebase menggunakan package `com.lefi.andri.newapp`, lalu unduh `google-services.json` untuk aplikasi tersebut.
2. Simpan file secara lokal (diabaikan Git), lalu set `GOOGLE_SERVICES_JSON` ke path file tersebut. Pada EAS, buat environment variable bertipe File dengan nama yang sama. `app.config.ts` menggunakannya sebagai `android.googleServicesFile`.
3. Unggah service account FCM V1 ke project Expo yang sudah tercantum di `app.json` melalui `npx eas-cli@latest credentials --platform android`. Pilih konfigurasi push Android/FCM V1. Service account hanya untuk EAS/backend, jangan dimasukkan ke aset aplikasi.
4. Bangun dan instal aplikasi baru, misalnya `npx eas-cli@latest build --platform android --profile development` atau profile `preview`. Penambahan native module tidak cukup melalui OTA update. Pastikan `EXPO_PUBLIC_API_URL` dapat diakses perangkat.
5. Jalankan `php artisan migrate` serta scheduler dari root Laravel. Pada Windows project ini, gunakan `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-scheduler.ps1`; pada server dengan konfigurasi PHP normal, gunakan `php artisan schedule:work`. Login pada aplikasi Android, lalu izinkan notifikasi. Token perangkat didaftarkan otomatis dan diperbarui saat aplikasi kembali aktif. Status sambungan dan tombol mencoba ulang ada pada layar Notifikasi.
6. Buat pengumuman langsung dan satu pengumuman dengan jadwal beberapa menit mendatang. Pastikan pengumuman terjadwal belum muncul sebelum waktunya; setelah tayang, periksa kotak notifikasi, status belum dibaca, push saat aplikasi di latar belakang, dan detail setelah push diketuk. Coba logout serta login ulang dengan akun berbeda untuk memeriksa pemisahan penerima.

Contoh Windows sebelum menjalankan build lokal/development tooling:

```powershell
$env:GOOGLE_SERVICES_JSON = 'D:\lokasi\google-services.json'
```

Pastikan scheduler tetap hidup; push langsung diproses pada putaran berikutnya, sedangkan pengumuman terjadwal diproses tiap menit. Jika izin Android ditolak, aktifkan lewat pengaturan aplikasi; notifikasi aplikasi tetap tersimpan. Pengujian push perangkat fisik memerlukan Firebase/FCM dan build tersebut.

Jika pengumuman terjadwal sudah melewati waktunya tetapi belum tampil, periksa scheduler Laravel. `php artisan announcements:publish` memproses jadwal jatuh tempo sekali, sedangkan `php artisan schedule:work` perlu tetap berjalan untuk pengumuman berikutnya. Menyalakan server API saja belum menjalankan scheduler. Di mobile, tarik Beranda ke bawah atau tekan Perbarui notifikasi setelah pengumuman diproses.

Pada Windows project ini, gunakan `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-scheduler.ps1` dari root Laravel untuk menjalankan scheduler dengan folder sementara yang dapat ditulis, termasuk pada proses PHP turunannya. Ini mengatasi kegagalan `A temporary file could not be opened` pada `C:\php_tmp`. Biarkan terminal scheduler terbuka bersama server API dan Metro.

Panel **Notifikasi perangkat** menjelaskan status push ke layar Android. Tombol **Coba aktifkan notifikasi Android** hanya muncul pada build Android yang mendukung pendaftaran push dan membutuhkan percobaan ulang; tombol ini tidak menayangkan pengumuman atau memperbarui isi kotak notifikasi. Expo Go menampilkan keterangan tanpa tombol tersebut, karena pengumuman dalam aplikasi tetap bekerja tanpa push.

Referensi resmi: [Expo SDK 58 Notifications](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/), [setup push](https://docs.expo.dev/push-notifications/push-notifications-setup/), dan [kredensial FCM V1](https://docs.expo.dev/push-notifications/fcm-credentials/).

## Menyiapkan Laravel

Dari root repository:

```powershell
php artisan migrate --seed
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/serve-api.ps1
```

Skrip server Windows di atas menggunakan folder sementara unggahan `storage/framework/tmp` yang dapat ditulis oleh PHP. Ini mencegah respons JSON berubah menjadi HTML berisi peringatan PHP saat selfie dikirim. Hentikan server lama pada port 8000 sebelum menjalankan skrip. Mengubah `.env` saja tidak mengubah konfigurasi folder sementara PHP.

Pengaturan kantor dikelola admin melalui menu **Settings** di web Laravel (`/admin/settings`). Perubahan langsung dipakai API, lalu diterima mobile saat dashboard diperbarui. Sebelum penyimpanan pertama melalui Settings, nilai awal berasal dari `.env` Laravel:

```dotenv
ATTENDANCE_COMPANY="Nama Perusahaan"
ATTENDANCE_OFFICE="Nama Kantor"
ATTENDANCE_LATITUDE=
ATTENDANCE_LONGITUDE=
ATTENDANCE_RADIUS_METERS=100
ATTENDANCE_MAX_ACCURACY_METERS=100
ATTENDANCE_START_TIME=08:00
ATTENDANCE_END_TIME=17:00
```

Salin latitude dan longitude kantor yang sebenarnya dari Google Maps (angka pertama latitude, angka kedua longitude). Koordinat wajib diisi untuk WFO; API menolak WFO dengan status 503 jika belum dikonfigurasi. WFH/WFA yang sudah disetujui tetap dapat mencatat GPS dan selfie. Jalankan `php artisan config:clear` setelah mengubah pengaturan. Hari kerja dan hari libur juga dapat diatur melalui menu Settings. Nilai awalnya berasal dari `config/attendance.php`. Jadwal awal Senin–Jumat, tanpa hari libur nasional otomatis.

## Menghubungkan mobile

```powershell
cd PresensiMobile
npm ci
Copy-Item .env.example .env
```

Layar login menyediakan kolom **URL API**. Isi alamat server, email, dan password, lalu tekan **Masuk**. URL disimpan pada perangkat dan tetap dipakai setelah aplikasi dibuka ulang atau logout. Alamat server tanpa `/api/v1` otomatis dilengkapi. Tombol **Gunakan URL bawaan** mengembalikan isian ke nilai `EXPO_PUBLIC_API_URL` dari `PresensiMobile/.env`; tekan Masuk untuk menerapkannya.

Jika aplikasi gagal memulihkan sesi karena IP server berubah, pilih **Ubah URL API dan login ulang** pada layar gagal koneksi. Sesi lokal dihapus agar token server lama tidak dikirim ke server baru. Isi IP terbaru pada layar login. Alamat yang sudah tersimpan pada perangkat mengesampingkan perubahan `.env` sampai diganti melalui layar login.

Atur URL pada layar login atau nilai bawaan `EXPO_PUBLIC_API_URL` pada `PresensiMobile/.env`:

| Perangkat | URL API |
| --- | --- |
| Browser pada komputer Laravel | `http://localhost:8000/api/v1` |
| Emulator Android | `http://10.0.2.2:8000/api/v1` |
| HP fisik, Wi-Fi sama | `http://IP-LAN-KOMPUTER:8000/api/v1` |
| Production | `https://domain-api-anda/api/v1` |

Untuk HP fisik, gunakan IPv4 komputer dari `ipconfig`, jalankan Laravel dengan host `0.0.0.0`, dan izinkan port 8000 di firewall jaringan privat. `localhost` pada HP menunjuk HP itu sendiri. Domain Herd `.test` perlu DNS yang dapat diakses HP; IP LAN lebih sederhana untuk pengembangan.

```powershell
npm start
# Pengembangan web:
npm run web
```

`npm start` secara eksplisit memakai **Expo Go**, dengan alamat Metro `exp://...`. Jika QR membuka halaman pilihan aplikasi, pilih Expo Go. Project juga memasang `expo-dev-client` untuk pengujian push, sehingga perintah polos `npx expo start` dapat memilih development build dan menghasilkan tautan `exp+new-app://...`. Tautan development build perlu dibuka dengan aplikasi development build yang sudah diinstal. Untuk mode tersebut, jalankan `npm run start:dev-client`.

Jika Expo Go menampilkan **Something went wrong** sebelum login:

1. Hentikan Metro lama dengan `Ctrl+C`, lalu jalankan `npm run start:clear` dari folder `PresensiMobile`.
2. Pastikan terminal menampilkan **Using Expo Go** dan alamat `exp://...`, lalu scan QR baru dari Expo Go.
3. HP dan komputer harus berada di jaringan yang sama. Buka `http://IP-KOMPUTER:PORT/status` dari browser HP, dengan IP/port yang tampil pada Metro. Respons normal adalah `packager-status:running`. Jika tidak dapat diakses, koneksi jaringan ke Metro belum tersedia; perubahan URL API Laravel tidak memperbaiki akses Metro.
4. Pastikan Expo Go Android mendukung SDK 58 sesuai versi `expo` project. Jika terdapat pesan versi tidak kompatibel, unduh versi yang cocok melalui [expo.dev/go](https://expo.dev/go).
5. Jika LAN tidak dapat diakses, gunakan `npx expo start --go --tunnel` lalu scan QR baru. Tunnel SDK 58 memerlukan login akun Expo pada CLI. Tunnel Metro tidak membuat API Laravel lokal menjadi dapat diakses dari jaringan lain.
6. Bila masih gagal, buka **View error log** pada layar error dan periksa pesan lengkapnya. `Failed to download remote update` menunjukkan kegagalan mengunduh project dari Metro; error tersebut muncul sebelum kode login/API berjalan.

Referensi: [mode Expo CLI](https://docs.expo.dev/more/expo-cli/#launch-target), [koneksi development server](https://docs.expo.dev/troubleshooting/development-server-connection/), dan [versi Expo Go](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/).

Modul kamera, lokasi, dan SecureStore sudah ditambahkan. Buat development build setelah perubahan modul/izin native:

```powershell
npx eas-cli@latest build --profile development --platform android
npm run start:dev-client
```

Konfigurasi `app.config.ts` mengizinkan HTTP untuk build development/preview agar URL IP lokal dapat diganti pada layar login. Build lama yang belum mengizinkan HTTP perlu dibangun ulang untuk memakai HTTP lokal; Expo Go dapat digunakan untuk pengembangan. Profil build `production` wajib memakai HTTPS, termasuk URL yang diisi pada layar login. Tetapkan `EXPO_PUBLIC_API_URL` pada environment EAS sebagai alamat bawaan sebelum membangun aplikasi. Tidak ada secret yang perlu ditaruh pada variabel `EXPO_PUBLIC_*`.

### APK untuk dipasang langsung

Profil `preview` di `eas.json` menghasilkan APK mandiri, dengan `developmentClient` tidak diaktifkan. Aplikasi dapat dibuka tanpa Metro/Expo Go. URL API bawaan profil ini adalah `http://192.168.100.26:8000/api/v1`; ganti melalui layar login jika IP server berubah. Untuk server LAN, HP dan komputer server harus berada pada jaringan yang saling terhubung dan server Laravel tetap berjalan.

Jalankan dari folder `PresensiMobile` setelah mengizinkan pengunggahan source mobile ke project Expo yang terhubung:

```powershell
npx --yes eas-cli@latest build --platform android --profile preview
```

EAS membangun dan menandatangani APK di cloud. File `.env`, file kunci, dan kredensial yang cocok dengan `.gitignore` tidak disertakan; URL API publik untuk build diberikan melalui `preview.env`. Setelah build berstatus selesai, unduh APK dari tautan artifact pada halaman build. Jangan memakai profil `production` untuk kebutuhan APK ini karena profil tersebut ditujukan untuk distribusi store dan memerlukan API HTTPS.

Kamera dan geolokasi web memerlukan HTTPS atau localhost. Akses web melalui IP LAN dengan HTTP tidak dapat dipakai untuk pengambilan GPS/selfie. Untuk preview browser lintas origin, tambahkan origin Expo ke `CORS_ALLOWED_ORIGINS` pada Laravel.

## Login dan penggunaan

Kalender **Jadwal Kerja** menandai libur nasional dengan warna merah, nama pada detail tanggal, dan daftar libur bulan berjalan. Data berasal dari API yang sama dengan kalender web; 2026–2027 mengikuti penetapan Kemenko PMK, tahun lainnya merupakan referensi kalender. Hari kerja kantor mengikuti Settings admin, termasuk aktivasi tanggal nasional sebagai libur kantor. Penanda nasional dan pengajuan disetujui tetap tampil bersamaan pada tanggal yang sama.

Menu **Pengajuan** mempunyai lima pilihan: **Ajukan Cuti**, **Izin & Sakit**, **Dinas Luar**, **WFH & WFA**, dan **Jadwal Kerja**. Izin & Sakit menyediakan pilihan izin pribadi atau izin sakit. Setiap pengajuan berlaku untuk satu hari kerja, dengan alasan 10–500 karakter. Untuk dinas luar, tuliskan lokasi tujuan serta keperluannya pada alasan. Untuk WFH/WFA, tuliskan lokasi, alasan, dan rencana kerja. Riwayat menampilkan status, nama peninjau, dan catatan keputusan. Pembatalan pengajuan menunggu meminta konfirmasi terlebih dahulu.

**WFH/WFA wajib disetujui per pengajuan.** Setelah admin/manager lain menyetujui tanggal dan mode yang diminta, perbarui dashboard, pilih WFH atau WFA, lalu lakukan presensi masuk/pulang. GPS dan selfie tetap wajib; radius kantor hanya berlaku untuk WFO. Mode masuk dikunci sampai pulang. WFO tetap dapat dipilih jika datang ke kantor. Persetujuan sendiri tidak diperbolehkan dan persetujuan hari lain tidak dapat dipakai. Persetujuan tanpa presensi tidak dihitung hadir atau izin/cuti. Riwayat menampilkan mode, dan laporan web admin menyediakan filter mode. WFH tidak memvalidasi radius rumah; lokasi aktual dicatat dari GPS. Jalankan migrasi backend sebelum memakai fitur ini.

Ketuk kolom **Tanggal pengajuan** untuk membuka datepicker. Ketuk judul bulan untuk memilih bulan/tahun, lalu ketuk tanggal yang diinginkan. Tanggal lampau dan hari libur menurut Settings kantor tidak dapat dipilih. Tombol **Batal**, tombol kembali Android, atau menutup dialog mempertahankan tanggal sebelumnya. Filter **Bulan riwayat** menyediakan pilihan bulan/tahun tanpa mengetik `YYYY-MM`; tekan **Tampilkan** untuk menerapkan pilihan. Datepicker memakai komponen React Native yang sudah tersedia, sehingga tidak memerlukan modul native tambahan untuk Expo Go.

Form login dan halaman dalam aplikasi menyesuaikan ruang saat keyboard Android/iPhone terbuka, lalu menggulir ke kolom aktif. Navigasi bawah disembunyikan sementara saat mengetik dan tampil kembali setelah keyboard ditutup. Tombol **Berikutnya** pada keyboard berpindah dari URL API ke email/password, atau antar-kolom ubah password. Perbaikan ini juga dapat dimuat melalui reload Expo Go. Uji langsung pada HP dengan mengetuk password login, ketiga kolom ubah password, dan membuka/menutup keyboard beberapa kali; pastikan kolom aktif terlihat dan nilai isian tetap tersimpan.

Admin dan manager dapat meninjau pengajuan pegawai lain, dengan catatan keputusan terpisah untuk setiap pengajuan. Data pengajuan dan keputusan tersinkron dengan web Laravel. Kalender **Jadwal Kerja** mengambil jadwal kantor dari `/work-schedule`, menyediakan pergantian bulan serta tombol Perbarui, dan menandai pengajuan sendiri yang telah disetujui. Jadwal dan hari libur dikelola admin melalui Settings web; tidak ada pengajuan perubahan jadwal.

Seeder lokal/testing menyediakan akun `admin@example.com`, `manager@example.com`, dan `employee@example.com`, dengan password awal `password`. Seeder tidak mereset password atau role akun yang sudah ada. Akun lain dapat didaftarkan melalui web Laravel lalu diberi role oleh admin.

- Login menyimpan token 30 hari di SecureStore Android/iOS; preview web memakai sessionStorage. Token dicabut saat logout dan token tidak valid mengarahkan kembali ke login.
- Masuk dan pulang wajib mengambil selfie kamera depan serta GPS baru. Izinkan kamera dan lokasi presisi. Server memeriksa radius kantor untuk WFO, persetujuan pengguna/tanggal/mode untuk WFH/WFA, akurasi, umur lokasi maksimal 2 menit, penanda lokasi simulasi, format/ukuran gambar, dan duplikasi presensi.
- Unggahan selfie memakai `File` dari `expo-file-system` dan `expo/fetch`, sesuai SDK 58. Objek file lama berbentuk `{ uri, name, type }` tidak didukung serializer `expo/fetch` dan dapat gagal sebelum mencapai API. Jika file selfie sudah tidak tersedia, ambil ulang GPS dan selfie. Jika pengiriman melewati batas waktu, periksa Riwayat sebelum mencoba kembali.
- Foto disimpan privat di Laravel. Waktu presensi ditentukan server dalam WIB; statistik menggunakan data database. Riwayat mendukung filter bulan dan pemuatan halaman berikutnya.
- Pengajuan berlaku satu tanggal kerja per pengajuan. Admin/manager melihat bagian persetujuan tim pada halaman Pengajuan, dapat menyetujui/menolak pengajuan pegawai lain; pengajuan sendiri tidak dapat disetujui sendiri. Pengajuan menunggu dapat dibatalkan pemiliknya.
- Jadwal mengikuti konfigurasi server. Profil memakai akun login, dengan perubahan nama, password, dan logout.
- Tarik layar untuk memperbarui dashboard; riwayat/pengajuan memiliki tombol Perbarui sendiri. Kegagalan jaringan tidak membuat presensi palsu atau pengajuan lokal.

Selfie merupakan bukti foto, belum mencakup pengenalan wajah atau pemeriksaan liveness. Lokasi dari perangkat dan penanda mocked bukan jaminan anti-spoofing mutlak. Tidak ada mode presensi offline, shift lintas tengah malam, kuota cuti, atau persetujuan berjenjang. Checkout tersedia pada tanggal WIB yang sama dengan check-in. Persetujuan cuti sehari penuh memblokir check-in pada hari tersebut, termasuk jenis dinas luar.

Pengumuman berasal dari database Laravel dan dikelola admin melalui menu Pengumuman. Dashboard hanya menampilkan pengumuman yang sudah tayang.

## Pemeriksaan

```powershell
npm run typecheck
npm run lint
npm test
npx expo export --platform web
```

`npm test` memeriksa unggahan selfie dengan serializer multipart Expo yang terpasang, autentikasi, dan penanganan kegagalan. Tes API berada di `tests/Feature/MobileApiTest.php` pada Laravel. Kamera, GPS, izin sistem, dan koneksi Wi-Fi tetap perlu uji langsung di HP pada lokasi kantor yang sebenarnya.

Dokumentasi SDK: [kamera](https://docs.expo.dev/versions/v58.0.0/sdk/camera/), [lokasi](https://docs.expo.dev/versions/v58.0.0/sdk/location/), [unggahan file](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/#uploading-files-using-expofetch), [SecureStore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/), dan [environment variables](https://docs.expo.dev/guides/environment-variables/).
