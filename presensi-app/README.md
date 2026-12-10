# PresensiApp

Aplikasi Laravel 13 + Inertia React dengan template Metronic, Spatie Permission 8, dan Spatie Activitylog 5. Backend berada pada root project; aplikasi mobile berada di `PresensiMobile`.

Laravel juga menyediakan API untuk aplikasi Expo/React Native di `PresensiMobile`. Panduan koneksi perangkat dan penggunaan aplikasi ada di [PresensiMobile/README.md](PresensiMobile/README.md).

## Validasi dan verifikasi pendaftaran

Pendaftaran lewat `/register` membuat akun employee berstatus **Menunggu verifikasi**, lalu kembali ke login dengan informasi menunggu admin. Akun belum dapat login ke web maupun mobile. Nama, email, dan password tetap divalidasi server; field status, pemeriksa, dan role yang dikirim pendaftar tidak dapat mengaktifkan atau menaikkan hak akses akun sendiri.

Admin membuka **Pengguna**, memfilter **Menunggu verifikasi**, lalu menekan **Validasi & Verifikasi** pada pendaftar. Setelah memeriksa data, centang konfirmasi pemeriksaan dan pilih **Verifikasi & Aktifkan**. Untuk menolak, isi catatan lalu pilih **Tolak**. Nama pemeriksa, waktu WIB, keputusan, dan catatan tersimpan pada akun serta Log Aktivitas. Keputusan hanya dapat diberikan sekali oleh admin dengan permission `users.manage`; manager/employee tidak dapat memverifikasi. Akun ditolak tetap tidak dapat login. Pemeriksaan ini merupakan persetujuan admin perusahaan; tidak mengklaim verifikasi kepemilikan email melalui tautan email.

Akun yang sudah ada sebelum migrasi tetap aktif. Akun dari **Tambah pengguna** oleh admin juga langsung aktif. Middleware melindungi sesi web dan seluruh endpoint API terautentikasi agar akun yang belum disetujui tidak dapat melewati pemeriksaan login. Jalankan `php artisan migrate` pada instalasi lain; migrasi `2026_12_09_130000_add_registration_review_to_users` sudah diterapkan secara lokal.

Skeleton tampil saat navigasi GET web, pemuatan peta dan kalender Settings, serta pemuatan akun/dashboard, riwayat, pengajuan, jadwal, pengumuman, dan notifikasi mobile. Form web tetap terpasang selama navigasi memuat sehingga nilai isian tidak dibuang. Data mobile yang sudah dimuat tetap terlihat saat mengambil halaman tambahan. Animasi skeleton menghormati pengaturan pengurangan gerakan perangkat/browser, dan error tetap menampilkan pesan serta pilihan mencoba kembali.

## API presensi mobile

Base URL: `/api/v1`. Semua endpoint selain login memakai header `Authorization: Bearer <token>` dan `Accept: application/json`. Login menerima akun pengguna Laravel yang sama dengan web; tidak ada registrasi role administratif dari mobile.

| Method | Endpoint | Fungsi |
| --- | --- | --- |
| POST | `/auth/login` | Login: `email`, `password`, `device_name`; hasil `token` dan `user` |
| POST | `/auth/logout` | Mencabut token perangkat saat ini |
| GET / PATCH | `/me` | Profil akun; perubahan hanya `name` |
| PUT | `/me/password` | `current_password`, `password`, `password_confirmation`; mencabut token perangkat lain |
| GET | `/dashboard` | Presensi hari ini, ringkasan bulan, 5 riwayat terakhir, pengaturan kantor dan 5 pengumuman terbaru yang sudah tayang |
| GET | `/announcements?page=1` | Seluruh pengumuman yang sudah tayang, 20 data per halaman |
| GET | `/notifications?page=1` | Kotak notifikasi pengguna, 20 per halaman; `unreadCount` di semua halaman |
| GET | `/notifications/{id}` | Detail notifikasi milik pengguna |
| PATCH | `/notifications/{id}/read` | Tandai satu notifikasi milik pengguna sebagai dibaca |
| PATCH | `/notifications/read-all` | Tandai seluruh notifikasi milik pengguna sebagai dibaca |
| POST / DELETE | `/push-devices` | Daftarkan/hapus Expo push token Android (`token`) untuk sesi perangkat saat ini |
| GET | `/attendances?month=YYYY-MM&page=1` | Riwayat milik pengguna, 20 data per halaman; bulan opsional |
| POST | `/attendances/check-in` | Presensi masuk, multipart GPS dan selfie |
| POST | `/attendances/check-out` | Presensi pulang, multipart GPS dan selfie baru |
| GET | `/attendances/{id}/photo/in` atau `/photo/out` | Foto privat: pemilik atau admin/manager |
| GET / POST | `/leave-requests` | Daftar milik pengguna / pengajuan baru (`type`, `date`, `reason`) |
| DELETE | `/leave-requests/{id}` | Membatalkan pengajuan menunggu milik sendiri; riwayat tetap tersimpan |
| GET | `/leave-reviews` | Antrian pengajuan pengguna lain; admin/manager |
| PATCH | `/leave-reviews/{id}` | `status`: `approved`/`rejected`, `review_note` opsional; admin/manager |

Daftar memakai respons Laravel resource `{data, links, meta}`; objek tunggal memakai `{data}` kecuali login. Kesalahan memakai `{message, errors?}`. Status penting: 401 token tidak valid, 403 akses ditolak, 409 duplikasi/konflik, 422 validasi, 429 batas permintaan, dan 503 koordinat atau penyimpanan belum siap. Login dibatasi 10 permintaan/menit per IP, endpoint terautentikasi 120/menit, dan presensi 10/menit.

Presensi menerima `multipart/form-data`: `work_mode` (`wfo`, `wfh`, atau `wfa`), `latitude`, `longitude`, `accuracy` (meter), `captured_at` (ISO 8601 bertimezone dari timestamp GPS), `mocked` (`0`), dan `selfie` (JPEG/PNG maksimal 5 MB, dimensi 100–8192 piksel). Server menghitung jarak dengan Haversine; radius kantor berlaku untuk WFO. Semua mode menolak akurasi buruk, timestamp lebih lama dari 2 menit atau lebih dari 30 detik di masa depan, serta penanda lokasi simulasi. WFH/WFA memerlukan pengajuan yang disetujui untuk pengguna, tanggal WIB, dan mode yang sama. Klien lama tanpa `work_mode` memakai WFO saat masuk dan mode tersimpan saat pulang. Waktu presensi disimpan UTC dan disajikan WIB. Constraint unik pengguna/tanggal dan transaksi mencegah presensi ganda. Bukti foto disimpan pada disk `local` privat, bukan `public/storage`.

Admin dapat mengatur kantor melalui menu **Settings** (`/admin/settings`): nama perusahaan/kantor, latitude/longitude, radius presensi, batas akurasi GPS, jam masuk/pulang, hari kerja, dan tanggal libur. Pengaturan disimpan di tabel `system_settings`, langsung dipakai oleh API pada permintaan berikutnya, dan perubahan dicatat pada kategori activity log `settings`. Hanya role `admin` yang dapat membuka dan menyimpan halaman ini. Di mobile, perbarui dashboard untuk mengambil pengaturan baru.

Menu **Presensi** untuk admin (`/admin/attendances`) menampilkan kalender bulanan dengan jumlah presensi pada tiap tanggal. Klik tanggal untuk melihat daftar karyawan beserta jam masuk/pulang dalam WIB, status keterlambatan, jarak GPS dari kantor, dan tautan selfie privat. Ringkasan harian mencakup total hadir, tepat waktu, terlambat, dan sudah pulang. Daftar dibagi 20 baris per halaman; filter tanggal tetap tersimpan saat berpindah halaman. Tanggal tanpa catatan menampilkan daftar kosong, bukan status alpa otomatis. Hanya admin yang dapat mengakses laporan dan foto melalui halaman ini.

Sebelum pengaturan pertama disimpan, nilai awal berasal dari `.env` dan `config/attendance.php`. Nilai tersimpan di database didahulukan setelah admin menekan Simpan. Kedua koordinat boleh dikosongkan untuk menonaktifkan presensi WFO; jika diisi, keduanya wajib valid. WFH/WFA yang sudah disetujui tetap tersedia. Radius awal 100 meter dan batas akurasi awal 100 meter. Zona waktu tetap Asia/Jakarta (WIB), dan GPS/selfie tetap wajib. Pengaturan baru berlaku pada presensi berikutnya; jam acuan dan status terlambat presensi yang sudah tersimpan tetap dipertahankan. Hari libur memengaruhi kalender, pengajuan, dan perhitungan tanpa kabar. Pengumuman dikelola melalui menu Pengumuman.

## Work from Home dan Work from Anywhere

1. Pegawai membuka **Pengajuan → WFH & WFA** di web atau mobile, memilih mode dan satu tanggal kerja, lalu mengisi lokasi, alasan, dan rencana pekerjaan (10–500 karakter).
2. Admin atau manager lain menyetujui/menolak setiap pengajuan melalui **Persetujuan pengajuan tim**. Pengajuan menunggu, ditolak, dibatalkan, milik orang lain, atau tanggal/mode berbeda tidak mengizinkan presensi jarak jauh.
3. Pada tanggal yang disetujui, perbarui dashboard mobile dan pilih **WFH** atau **WFA**, lalu ambil GPS dan selfie saat masuk/pulang. WFO tetap tersedia jika pegawai datang ke kantor. Mode masuk dikunci hingga presensi pulang.
4. Riwayat mobile menampilkan mode; laporan web admin menampilkan mode dan rencana kerja serta filter **WFO / WFH / WFA** yang berlaku pada daftar, kalender, ringkasan, dan pagination.

Persetujuan WFH/WFA tidak otomatis mencatat hadir atau menambah jumlah izin/cuti. Pegawai tetap perlu melakukan presensi; tanpa presensi pada hari kerja yang telah berlalu tetap dihitung tanpa kabar. Jam kerja dan keterlambatan mengikuti Settings. GPS disimpan sebagai bukti lokasi aktual tanpa geofence rumah atau pembatas radius kantor untuk WFH/WFA. Tidak ada pelacakan lokasi terus-menerus.

Jalankan `php artisan migrate` saat memasang perubahan ini pada instalasi lain. Migrasi `2026_12_09_120000_add_work_mode_to_attendances` menambah mode dengan nilai awal WFO untuk catatan lama dan relasi pengajuan persetujuan. Migrasi sudah diterapkan pada database lokal.

## Pengumuman dan push Android

Admin membuka **Pengumuman** (`/admin/announcements`), mengisi judul, kategori, isi, serta tanggal/jam tayang dalam WIB. Kosongkan jadwal untuk tayang langsung. Jadwal lampau juga langsung tayang. Jadwal mendatang dapat diubah atau dibatalkan sebelum tayang. Pengumuman yang sudah tayang tidak dapat diubah atau dibatalkan, agar isi notifikasi konsisten. Perubahan dicatat pada activity log `announcements`.

Saat tayang, pengumuman membuat satu notifikasi untuk setiap akun yang ada pada waktu publikasi. Status dibaca disimpan per pengguna di server, sehingga tetap sama setelah aplikasi dibuka ulang atau dipakai pada perangkat lain. Akun yang dibuat kemudian dapat membaca seluruh pengumuman melalui halaman Pengumuman. Dashboard menampilkan lima pengumuman terbaru; tombol Semua membuka daftar berhalaman. Ikon lonceng membuka kotak notifikasi, dengan penanda belum dibaca. Pengumuman mendatang tidak disertakan dalam API mobile.

Jalankan migrasi dan scheduler dari root:

```powershell
php artisan migrate
php artisan schedule:work
```

`composer run dev` juga menjalankan scheduler. Jika memakai Herd atau server API terpisah, biarkan `schedule:work` hidup di terminal tersendiri. Pada production, jalankan cron `* * * * * cd /path/presensi-app && php artisan schedule:run >> /dev/null 2>&1` atau Windows Task Scheduler setiap menit. Jangan menjalankan keduanya untuk instalasi yang sama. Scheduler yang berhenti membuat pengumuman terjadwal tertunda; pengumuman akan diproses pada putaran berikutnya saat scheduler hidup kembali. Ketepatan jadwal adalah per menit, dan pengiriman push bergantung koneksi serta layanan push.

Pada Windows ini, jalankan scheduler melalui skrip berikut agar proses PHP utama dan proses turunannya menggunakan folder sementara project yang dapat ditulis, menggantikan `C:\php_tmp` yang tidak dapat diakses:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-scheduler.ps1
# Pemeriksaan satu putaran tanpa worker yang terus hidup:
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/run-scheduler.ps1 -Once
```

Skrip hanya mengatur environment proses scheduler dan file INI sementara di `storage/framework`; `php.ini` sistem tidak diubah. Jika memakai skrip ini, tidak perlu menjalankan `php artisan schedule:work` terpisah. Server API (`scripts/serve-api.ps1`) dan scheduler perlu tetap hidup ketika memakai Herd/Metro secara terpisah.

Perintah `php artisan announcements:publish` memublikasikan seluruh jadwal jatuh tempo dan memproses maksimal 500 push tertunda. Publikasi, notifikasi, dan antrean push disimpan dalam satu transaksi; pengulangan perintah tidak menggandakan notifikasi. Pengumuman yang langsung tayang masuk ke kotak notifikasi saat disimpan, dan push dikirim pada putaran scheduler berikutnya. Pengiriman push memakai antrean database tersendiri, sehingga tidak memerlukan queue worker Laravel. Kegagalan sementara dicoba ulang hingga lima kali dengan jeda bertambah. Setelah itu, baris `announcement_pushes` berstatus `failed` perlu ditinjau operator. Untuk mencoba ulang setelah penyebab diperbaiki, pilih baris gagal yang sesuai lalu reset `status=pending`, `attempts=0`, dan `next_attempt_at=null`; pengiriman ulang tidak membuat notifikasi aplikasi baru. Pengiriman jaringan dengan hasil tidak pasti dapat menyebabkan push ganda; notifikasi dalam aplikasi tetap satu per pengguna.

`php artisan announcements:receipts` dijalankan scheduler setiap lima menit untuk memeriksa tiket yang telah berumur 15 menit. Status `accepted` berarti diterima Expo; `delivered` berarti diteruskan ke FCM, bukan bukti bahwa pengguna sudah melihatnya. Token `DeviceNotRegistered` dihapus. Logout/pencabutan sesi menghapus perangkat terkait, sesi kedaluwarsa tidak menerima push, dan antrean akun lama dilewati jika perangkat beralih akun. Kegagalan push tidak menghapus notifikasi di aplikasi.

Push Android memerlukan build native baru dan kredensial Firebase. Petunjuk ada di [PresensiMobile/README.md](PresensiMobile/README.md#push-notification-android). Jika enhanced push security diaktifkan pada Expo, isi `EXPO_ACCESS_TOKEN` di `.env` backend saja lalu jalankan `php artisan config:clear`. Token server tidak boleh memakai awalan `EXPO_PUBLIC_`.

Respons daftar pengumuman memakai `{data, meta}`. Respons kotak notifikasi memakai paginator Laravel `{data, current_page, last_page, total, ...}` ditambah `unreadCount`. Endpoint detail memakai `{data}`; mutasi status dibaca dan perangkat mengembalikan 204. Endpoint perangkat hanya menerima sesi bearer Sanctum, dan token tidak dikirim kembali pada respons.

Verifikasi fitur pengumuman: 131 tes backend lulus (674 assertions), termasuk 19 kasus pengumuman/push dengan HTTP Expo dipalsukan pada tes. TypeScript dan ESLint mobile lulus; build Vite, export web, dan bundel Hermes Android berhasil. Migrasi tabel pengumuman sudah diterapkan pada database lokal. Pengiriman push nyata masih perlu diuji setelah Firebase/FCM dan build Android siap. Akses browser sesi ini tidak tersedia untuk pemeriksaan visual.

Pengajuan satu hari hanya berlaku pada hari kerja, tanpa tumpang tindih dengan pengajuan aktif atau presensi. Persetujuan sendiri dilarang. Admin/manager tidak dapat menyetujui tanggal yang sudah memiliki presensi. Cuti, izin, sakit, dan `Dinas luar` yang disetujui memblokir check-in sehari penuh; WFH/WFA yang disetujui mengizinkan presensi jarak jauh. Belum ada kuota cuti atau shift lintas tengah malam; checkout harus pada tanggal WIB yang sama. Selfie merupakan bukti foto, belum pengenalan wajah/liveness; data GPS perangkat tidak menjamin anti-spoofing mutlak.

Untuk pengembangan di Windows: jalankan `php artisan migrate --seed`, lalu `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/serve-api.ps1`. Server API mendengarkan `0.0.0.0:8000` dan memakai folder sementara unggahan yang dapat ditulis di `storage/framework/tmp`. Skrip ini mencegah peringatan startup PHP mengenai folder sementara merusak respons JSON saat menerima selfie. Port lain dapat dipilih dengan `-Port 8001`. Konfigurasi folder unggahan harus diberikan saat PHP dimulai; pengaturan `.env` Laravel tidak menggantikan `upload_tmp_dir` PHP.

Atur `EXPO_PUBLIC_API_URL` di `PresensiMobile/.env` sesuai IP LAN komputer untuk HP fisik. Tambahkan origin web Expo yang digunakan ke `CORS_ALLOWED_ORIGINS` bila diperlukan. Production memakai HTTPS dan folder `upload_tmp_dir` yang dapat ditulis oleh PHP.

## Menjalankan aplikasi

Input tanggal pengajuan pada web dan mobile memakai datepicker. Klik/ketuk kolom tanggal untuk membuka kalender, pilih bulan/tahun, lalu pilih tanggal. Tanggal lampau serta hari di luar jadwal kerja/libur kantor dinonaktifkan untuk pengajuan. Format yang dikirim ke API tetap `YYYY-MM-DD`. Filter bulan riwayat mobile juga dapat dipilih melalui kalender bulan/tahun. Pada pengumuman web, pilih tanggal lewat kalender lalu jam tayang dalam WIB; **Kosongkan tanggal** mengembalikan pilihan tayang langsung.

Menu **Pengajuan** tersedia pada web (`/pengajuan`) dan mobile untuk seluruh pengguna yang login. Pilih **Ajukan Cuti**, **Izin & Sakit** (izin pribadi atau izin sakit), **Dinas Luar**, **WFH & WFA**, atau **Jadwal Kerja**. Pengajuan berlaku untuk satu hari kerja; tuliskan alasan 10–500 karakter, termasuk tujuan dan keperluan untuk dinas luar. Riwayat web dapat difilter menurut jenis dan status. Pengajuan berstatus menunggu dapat dibatalkan oleh pemiliknya setelah konfirmasi.

Admin dan manager memproses pengajuan pegawai lain dari bagian **Persetujuan pengajuan tim** pada menu yang sama. Keputusan dan catatan langsung terlihat di web dan mobile. Pengguna tidak dapat memproses pengajuannya sendiri; pengajuan pada tanggal yang telah memiliki presensi atau pengajuan aktif ditolak. Cuti, izin, sakit, dan dinas luar yang sudah disetujui memblokir check-in; persetujuan WFH/WFA mengizinkan presensi dengan mode tersebut.

**Jadwal Kerja** (`/jadwal-kerja` pada web, `/jadwal` pada mobile) menampilkan kalender bulanan, jam kerja, kantor, hari kerja rutin, dan hari libur dari Settings. Kalender juga menandai pengajuan milik pengguna yang sudah disetujui. Endpoint `GET /api/v1/work-schedule?month=YYYY-MM` memakai autentikasi yang sama dengan API mobile dan hanya menyertakan pengajuan pengguna tersebut. Tidak diperlukan migrasi baru untuk fitur ini.

Menu **Settings** menyediakan peta [Leaflet](https://leafletjs.com/) melalui React Leaflet. Klik peta untuk menentukan titik kantor atau geser pin; lingkaran mengikuti radius presensi yang diisi. Kolom koordinat dan tombol lokasi perangkat tersinkron dengan peta. Peta dasar memakai OpenStreetMap dan memerlukan koneksi internet. Pin dan radius baru berlaku setelah **Simpan pengaturan**.

Kalender libur memakai [DayPicker](https://daypicker.dev/) dengan bahasa Indonesia dan zona waktu WIB. Klik beberapa tanggal untuk memilih libur kantor, atau gunakan daftar referensi Indonesia dari [date-holidays](https://github.com/commenthol/date-holidays) pada tahun yang ditampilkan. Tombol Tambahkan menggabungkan referensi dengan tanggal yang sudah dipilih tanpa menghapus libur khusus atau tanggal tahun lain. Tinjau tanggal sesuai penetapan resmi sebelum menyimpan; cuti bersama dan libur khusus dapat ditambahkan manual melalui kalender. Referensi paket tidak otomatis diaktifkan sebagai libur kantor.

Uji kalender, tanggal WIB, dan penggabungan tanggal lintas tahun: `npm run test:ui`.

Kebutuhan: PHP 8.5 beserta ekstensi database, Composer, Node.js, dan database sesuai `.env`.

```powershell
composer install
npm ci
php artisan migrate --seed
npm run dev
```

Buka domain project melalui Herd, atau jalankan `php artisan serve` di terminal lain. Untuk aset produksi jalankan `npm run build`.

Migrasi dan seeder sudah dijalankan pada database lokal saat integrasi. Instalasi di lingkungan lain tetap memerlukan `php artisan migrate --seed`. Seeder dapat dijalankan ulang tanpa membuat data ganda. Perubahan permission role selain `admin` dipertahankan ketika seeder dijalankan ulang.

## Akun contoh setiap role

Pada lingkungan `local` dan `testing`, `DatabaseSeeder` menjalankan `RolePermissionSeeder` terlebih dahulu, lalu `UserSeeder` untuk membuat akun berikut:

| Role | Email | Password |
| --- | --- | --- |
| `admin` | `admin@example.com` | `password` |
| `manager` | `manager@example.com` | `password` |
| `employee` | `employee@example.com` | `password` |

Jalankan `php artisan db:seed` jika migrasi sudah tersedia. Password disimpan sebagai hash melalui model `User`, dan email akun contoh sudah terverifikasi. Akun yang emailnya sudah ada dilewati tanpa mengubah nama, password, status verifikasi, atau role. `UserSeeder` tidak membuat akun contoh di lingkungan selain `local` dan `testing`.

## Mengaktifkan admin pertama

1. Daftarkan akun melalui `/register`.
2. Berikan role admin menggunakan email akun tersebut:

```powershell
php artisan app:grant-admin email-anda@example.com
```

Masuk atau buka ulang dashboard. Menu Pengguna, Role & Hak Akses, Log Aktivitas, dan Settings akan tersedia. Perintah ini hanya menerima pengguna yang sudah terdaftar dan mencatat pemberian role ke activity log.

## Role dan permission

Admin dapat menambahkan akun melalui **Pengguna → Tambah pengguna**, dengan nama, email unik, password beserta konfirmasi, dan role. Password minimal 8 karakter disimpan sebagai hash. Akun baru dapat dipakai login web dan mobile; sesi admin tetap aktif. Aksi pembuatan pengguna tercatat di Log Aktivitas tanpa menyimpan password. Formulir dan endpoint `POST /admin/users` khusus role admin, termasuk ketika role lain memiliki permission `users.manage`.

Kalender Jadwal Kerja web/mobile, kalender presensi admin, dan kalender Settings menandai hari libur nasional Indonesia. Kalender jadwal menyertakan daftar nama libur pada bulan yang dipilih. Data 2026 dan 2027 mengikuti [Kemenko PMK 2026](https://www.kemenkopmk.go.id/pemerintah-tetapkan-17-hari-libur-nasional-dan-8-hari-cuti-bersama-tahun-2026) dan [Kemenko PMK 2027](https://kemenkopmk.go.id/pemerintah-tetapkan-18-hari-libur-nasional-dan-8-cuti-bersama-tahun-2027); tahun lain pada rentang 2000–2100 memakai referensi `date-holidays`. Cuti bersama terpisah dari penanda nasional. Hari kerja presensi tetap mengikuti Settings kantor; admin dapat menambahkan tanggal nasional ke libur kantor melalui kalender Settings.

Web dan API memakai snapshot yang sama, `resources/data/indonesia-national-holidays.json`, tanpa meminta layanan kalender eksternal ketika digunakan. Untuk memperbarui, tambahkan penetapan resmi ke `resources/data/indonesia-holidays-official.json`, lalu jalankan `npm run holidays:generate`, `npm run test:ui`, dan `npm run build`. Data resmi menggantikan seluruh daftar referensi pada tahun terkait. Sertakan snapshot dalam deployment backend agar mobile menerima pembaruan yang sama.

| Role | Akses awal |
| --- | --- |
| `admin` | Dashboard, profil, role pengguna, permission role, seluruh activity log, Settings presensi |
| `manager` | Dashboard, profil, seluruh activity log |
| `employee` | Dashboard dan profil sendiri |

Pengguna yang baru mendaftar otomatis mendapat role `employee`. Pengguna lama tanpa role tetap bisa mengakses dashboard dan profil; admin dapat memberikan role melalui halaman Pengguna.

| Permission | Route |
| --- | --- |
| `users.manage` | `/admin/users`, perubahan role pengguna |
| `roles.manage` | `/admin/roles`, perubahan permission role |
| `activity.view` | `/admin/activity-logs` |

Pemeriksaan permission dilakukan oleh middleware `can` Laravel, dan menu React mengikuti permission yang dibagikan melalui Inertia. Alias middleware Spatie `role`, `permission`, dan `role_or_permission` juga terdaftar. Role admin dilindungi dari perubahan permission melalui UI/API, dan pengguna tidak dapat mengubah role sendiri melalui endpoint pengelolaan pengguna.

Role awal dikelola di `database/seeders/RolePermissionSeeder.php`. Halaman Role & Hak Akses mengatur permission role yang tersedia; pembuatan/penghapusan role tidak termasuk dalam halaman ini. Pemegang permission pengelolaan akses dapat memberikan akses administratif, sehingga permission tersebut hanya diberikan kepada pengelola yang dipercaya.

## Activity log

- Kategori `users`: pembuatan, perubahan, dan penghapusan akun. Hanya nama, email, dan status verifikasi yang dicatat; perubahan tanpa atribut relevan tidak membuat log kosong.
- Kategori `authentication`: login berhasil dan logout.
- Kategori `access-control`: perubahan role pengguna, permission role, dan pemberian admin dari console, termasuk nilai sebelum/sesudah perubahan.
- Halaman log memiliki filter kategori, paginasi, dan detail perubahan. Waktu ditampilkan dalam WIB.
- Activitylog v5 menyimpan perubahan atribut model di `attribute_changes`, sedangkan metadata tambahan berada di `properties`; keduanya ditampilkan pada detail log.
- Password, remember token, dan secret autentikasi dikecualikan dari pencatatan. Konfigurasi ada di `config/activitylog.php`.

## Komponen Metronic

Sumber: `metronic/metronic-template-vite` (template 9.5.0).

- Komponen asli `button`, `card`, `input`, `badge`, dan `table` disalin ke `resources/js/Components/metronic` agar aplikasi dapat dibangun secara mandiri.
- Stylesheet template berada di `resources/css/metronic`. Urutan import diperbaiki agar CSS layout Demo 1 ikut dikompilasi, dan pemindaian kelas Tailwind dibatasi ke source aplikasi.
- Layout autentikasi dan workspace disesuaikan untuk routing Inertia. Sidebar responsif, menu sesuai izin, serta tombol tema terang/gelap tersedia pada workspace.
- Entry layout demo pada folder sumber merujuk file pendukung yang tidak tersedia; karena itu layout aplikasi mengadaptasi stylesheet Demo 1 dan menggunakan komponen asli di atas.
- Aset yang digunakan disalin ke `public/media/app`.

Untuk halaman baru, gunakan `AuthenticatedLayout` dan import komponen dari `@/Components/metronic/...`. Komponen Breeze `PrimaryButton`, `SecondaryButton`, `DangerButton`, dan `TextInput` juga membungkus komponen Metronic sehingga formulir autentikasi/profil menggunakannya.

## Verifikasi

```powershell
npm run build
php vendor/bin/pest --compact
```

Tes memakai SQLite in-memory (`phpunit.xml`) agar tidak mengubah database aplikasi. Jika ekstensi SQLite CLI belum aktif, tetapi DLL tersedia, gunakan:

```powershell
php -d extension=pdo_sqlite -d extension=sqlite3 vendor/bin/pest --compact
```

Verifikasi API/mobile: 77 tes Laravel lulus (309 assertions), termasuk 22 tes API mobile; migrasi dan smoke test login/profil/dashboard/riwayat/pengajuan/logout pada database lokal berhasil. Typecheck dan ESLint mobile lulus, dan export web berhasil menghasilkan `PresensiMobile/dist`. Pemeriksaan visual browser belum tersedia pada sesi ini. Kamera/GPS dan koneksi HP masih perlu diuji langsung setelah koordinat kantor diisi.

Pada lingkungan Windows ini, PHP menunjuk direktori temporary yang tidak tersedia. Composer/Pint dapat dijalankan dengan override lokal tanpa mengubah `php.ini`:

```powershell
php -d sys_temp_dir=storage/framework C:/ProgramData/ComposerSetup/bin/composer.phar install
php -d sys_temp_dir=storage/framework vendor/bin/pint app database routes bootstrap config tests
```

Validasi integrasi: 49 tes lulus (169 assertions), build Vite berhasil, dan migrasi beserta seeder berhasil. Verifikasi visual browser belum dilakukan karena koneksi browser sesi tidak tersedia.

Composer melaporkan 79 security advisory pada 12 dependency saat instalasi. Pembaruan dependency di luar paket integrasi belum dilakukan; rincian dapat diperiksa dengan `composer audit`.
