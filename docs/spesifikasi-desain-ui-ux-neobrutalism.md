# Financial Manager Webapp: Panduan Desain UI/UX (Neobrutalism)

**Gaya Visual:** Soft Neobrutalism (Tegas, kontras tinggi, jujur, tanpa elemen dekoratif berlebihan) **Target Perangkat:** Mobile-First (PWA) & Desktop Web **Stack UI:** Tailwind CSS · shadcn/ui (dikustomisasi) · Lucide Icons (`stroke-width: 2.5`)

---

## 1. Filosofi Desain & Tujuan UX

Menggabungkan **Neobrutalism** dengan aplikasi keuangan pribadi menciptakan pengalaman yang **anti-membosankan** dan **sangat jelas terbaca** (*high scannability*). Angka saldo, batas anggaran, dan tombol aksi terlihat tegas tanpa tersembunyi di balik gradasi atau bayangan samar.

### 1.1 Tiga Aturan Utama UX

1. **Aturan 3 Ketukan (*3-Tap Transaction*):** Pengguna dapat membuka aplikasi, mengetuk tombol **+ Catat**, mengisi nominal & kategori, lalu menyimpan transaksi dalam waktu di bawah 7 detik.
2. **Hierarki Angka Mutlak:** Nominal uang selalu menggunakan font *monospace* (`tabular-nums`) agar digit lurus sejajar secara vertikal dan mudah dipindai sekilas.
3. **Umpan Balik Taktil (*Tactile Feedback*):** Setiap kartu dan tombol memiliki *hard shadow* (bayangan solid tanpa blur) yang bergeser saat ditekan, memberikan sensasi seperti menekan tombol fisik yang nyata.

---

## 2. Design System & Token Visual (Tailwind CSS)

### 2.1 Palet Warna

Gunakan latar belakang *off-white* hangat agar mata tidak cepat lelah dibandingkan putih murni (`#FFFFFF`), dipadukan dengan garis tepi hitam pekat dan warna aksen cerah untuk status finansial.

| Token | Hex | Kegunaan |
| --- | --- | --- |
| **Canvas (Background)** | `#FAF9F6` | Latar belakang utama halaman (*Warm Off-White*) |
| **Surface (Card)** | `#FFFFFF` | Latar kartu, modal, input form |
| **Ink (Border & Teks Utama)** | `#121212` | Garis tepi (`border-2`), bayangan solid, teks utama |
| **Muted Text** | `#525252` | Label sekunder, tanggal, catatan kecil |
| **Primary Accent (Aksi Utama)** | `#FFDE59` | Tombol utama (*+ Transaksi*), sorotan aktif (*Electric Yellow*) |
| **Income (Pemasukan)** | `#4ADE80` | Badge pemasukan, indikator saldo naik (*Mint Green*) |
| **Expense (Pengeluaran)** | `#FF6B6B` | Badge pengeluaran, peringatan budget $\ge 100\%$ (*Coral Red*) |
| **Transfer / Info** | `#60A5FA` | Badge transfer antar akun, tujuan tabungan (*Sky Blue*) |
| **Warning (80% Budget)** | `#FB923C` | Peringatan anggaran mendekati batas (*Vibrant Orange*) |

### 2.2 Tipografi

* **Heading & UI Label:** `Space Grotesk` atau `Plus Jakarta Sans` (Weight `700` / `800`, *tight tracking*).
* **Angka & Nominal Uang:** `JetBrains Mono` atau `Space Mono` dengan kelas CSS `tabular-nums` (wajib agar ribuan dan desimal sejajar rapi di tabel/daftar).

### 2.3 Aturan Border, Shadow & Radius (Ciri Khas Neobrutalism)

Agar tetap terlihat modern dan simpel (*clean neobrutalism*), hindari sudut yang terlalu tajam maupun terlalu bulat:

* **Border:** `border-2 border-[#121212]` ($2\text{px}$ solid hitam pekat pada seluruh kartu, tombol, dan input).
* **Border Radius:** `rounded-lg` ($8\text{px}$) untuk kartu besar, `rounded-md` ($6\text{px}$) untuk tombol & input, `rounded-full` untuk *badge* kategori/tag.
* **Hard Shadow (Tanpa Blur):**
  * Kartu standar: `shadow-[4px_4px_0px_0px_#121212]`
  * Modal / Drawer / FAB: `shadow-[6px_6px_0px_0px_#121212]`
  * Tombol saat ditekan (*active state*): `active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-all`

---

## 3. Struktur Navigasi & Tata Letak Responsif

* **Left Sidebar Tetap (Lebar `240px`):**
  * Bagian atas: **Workspace Switcher** (dropdown bergaya kotak tegas: *Keuangan Pribadi* / *Keluarga*).
  * Menu utama (ikon tebal + teks): *Dashboard*, *Transaksi*, *Akun & Dompet*, *Anggaran*, *Laporan*, *Pengaturan*.
  * Bagian bawah: Profil ringkas pengguna.
* **Main Content Area (Max-width `1200px`):** Padding lega (`p-6` hingga `p-8`) agar elemen memiliki ruang bernapas (*whitespace*) dan tidak terasa sesak.


* **Top Header Minimalis:** Nama halaman di kiri + pemilih bulan/periode (`< Des 2026 >`) di kanan.
* **Bottom Navigation Bar (5 Slot):**
  1. `Dashboard`
  2. `Transaksi`
  3. **`[ + ]` Tombol Aksi Utama (Tengah, warna `#FFDE59`, sedikit menonjol ke atas dengan shadow tebal)**
  4. `Anggaran`
  5. `Akun`

---

## 4. Wireframe & Komponen Kunci per Halaman

### 4.1 Dashboard (`/dashboard`)

Tata letak menggunakan *Bento Grid* dengan 4 blok utama:

```
+-------------------------------------------------------------------+
|  [ Workspace: Pribadi v ]                     [ < Des 2026 > ]    |
+-------------------------------------------------------------------+
|  +---------------------------+  +--------------+  +------------+  |
|  | TOTAL SALDO BERSIH        |  | PEMASUKAN    |  | PENGELUARAN|  |
|  | Rp 24.550.000             |  | +Rp 12.000rb |  | -Rp 5.450rb|  |
|  | [Kas] [BCA] [GoPay]       |  | (Hijau Mint) |  | (Coral Red)|  |
|  +---------------------------+  +--------------+  +------------+  |
|                                                                   |
|  +-------------------------------------+  +--------------------+  |
|  | ARUS KAS 6 BULAN (Bar Chart)        |  | STATUS ANGGARAN    |  |
|  | [Batang tebal ber-border hitam]     |  | Makan   [████░] 82%|  |
|  |                                     |  | Transp  [██░░░] 40%|  |
|  +-------------------------------------+  +--------------------+  |
|                                                                   |
|  +-------------------------------------------------------------+  |
|  | TRANSAKSI TERBARU                         [Lihat Semua ->]  |  |
|  | [Utensils] Kopi Kenangan · BCA         -Rp 28.000           |  |
|  | [Briefcase] Gaji Bulanan · BCA        +Rp 12.000.000        |  |
|  +-------------------------------------------------------------+  |
+-------------------------------------------------------------------+
```

### 4.2 Modal / Drawer Quick-Add Transaksi (Fokus Utama UX)

Dibuka lewat tombol `+ Transaksi`, tombol tengah di mobile, atau shortcut keyboard `N`. Menggunakan *Bottom Sheet* di mobile dan *Centered Modal* di desktop.

1. **Tab Tipe Transaksi (Segmented Control Besar):**
   * `[ Pengeluaran (#FF6B6B) ]` | `[ Pemasukan (#4ADE80) ]` | `[ Transfer (#60A5FA) ]`
2. **Input Nominal Raksasa (Auto-focus):**
   * Font `JetBrains Mono` ukuran `36px` (`text-4xl font-bold`).
   * Otomatis memformat pemisah ribuan saat diketik (`150.000`), namun menyimpan nilai bersih di *state*.
3. **Pemilih Akun & Kategori (Horizontal Pill / Grid Ikon):**
   * Default otomatis memilih akun yang terakhir kali dipakai user.
   * Grid kategori menampilkan ikon Lucide di dalam kotak berwarna dengan teks pendek di bawahnya (maksimal 8 kategori teratas + tombol *Lainnya*).
4. **Baris Detail Opsional (Collapsible / Ringkas):**
   * Tanggal (default: *Hari Ini*), Payee/Toko, Catatan, dan tombol lampirkan foto struk (Fase 2).
5. **Tombol Simpan Lebar Penuh (`w-full`):**
   * Warna `#FFDE59`, teks tebal `SIMPAN TRANSAKSI`, tinggi `48px` agar mudah dijangkau ibu jari.

### 4.3 Daftar Transaksi (`/transactions`)

* **Pengelompokan Harian:** Transaksi dikelompokkan per tanggal (*Hari Ini*, *Kemarin*, *Senin, 1 Des 2026*) dengan subtotal pengeluaran harian di sisi kanan header tanggal.
* **Baris Transaksi:**
  * Kiri: Kotak ikon kategori (`40x40px`, border `2px`, background sesuai warna kategori).
  * Tengah: Nama Payee/Kategori (tebal) + baris kedua berisi nama Akun & Catatan singkat (abu-abu).
  * Kanan: Nominal *monospace* (hijau dengan tanda `+` untuk pemasukan, hitam/merah dengan `-` untuk pengeluaran, biru dengan ikon panah `->` untuk transfer).
* **Filter Cepat:** Baris *chip* horizontal di atas daftar untuk filter *Semua*, *Pengeluaran*, *Pemasukan*, *Transfer*, serta dropdown *Akun* dan *Kategori*.

### 4.4 Anggaran (`/budgets`)

* **Progress Bar Neobrutalism:**
  * Wadah bar berbentuk persegi panjang tinggi `24px` dengan `border-2 border-[#121212]`.
  * Isi bar menggunakan warna solid:
    * $< 80\%$: Hijau Mint (`#4ADE80`)
    * $80\% - 99\%$: Oranye (`#FB923C`) + badge teks `"Hampir Habis!"`
    * $\ge 100\%$: Merah Coral (`#FF6B6B`) + badge teks `"Overbudget"`
* **Aksi Praktis:** Tombol *"Salin Anggaran Bulan Lalu"* di pojok kanan atas untuk memudahkan setup bulanan.

---

## 5. Spesifikasi Komponen UI (Referensi Kode Tailwind)

Gunakan kelas utilitas konsisten berikut agar seluruh tim/AI *code generator* menghasilkan tampilan seragam:

### 5.1 Kartu Utama (*NeoCard*)

```tsx
<div className="rounded-lg border-2 border-[#121212] bg-white p-5 shadow-[4px_4px_0px_0px_#121212]">
  {children}
</div>
```

### 5.2 Tombol Utama (*NeoButton Primary*)

```tsx
<button className="inline-flex items-center justify-center gap-2 rounded-md border-2 border-[#121212] bg-[#FFDE59] px-4 py-2.5 font-bold text-[#121212] shadow-[4px_4px_0px_0px_#121212] transition-all hover:bg-[#ffd633] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-50">
  {children}
</button>
```

### 5.3 Input Form (*NeoInput*)

```tsx
<input className="w-full rounded-md border-2 border-[#121212] bg-white px-3.5 py-2.5 font-medium text-[#121212] placeholder:text-[#737373] focus:bg-[#FFFDF0] focus:outline-none focus:ring-2 focus:ring-[#121212]" />
```

---

## 6. Interaksi Mikro, Empty State & Aksesibilitas

1. **Empty State yang Mengajak Aksi:**
   * Jika belum ada transaksi di bulan terpilih, tampilkan kotak bergaris putus-putus (`border-2 border-dashed border-[#121212]`) dengan ilustrasi geometris sederhana dan tombol `+ Catat Transaksi Pertama`.
2. **Optimistic Feedback:**
   * Saat transaksi disimpan, modal langsung tertutup dan baris transaksi baru langsung muncul di daftar dengan kilatan sorotan kuning lembut (`bg-[#FFDE59]/30`) selama 1 detik sebelum memudar ke putih.
3. **Kontras & Aksesibilitas (WCAG AA/AAA):**
   * Gaya Neobrutalism secara alami memiliki rasio kontras di atas `12:1` (teks `#121212` di atas `#FAF9F6` atau `#FFDE59`).
   * Pastikan status warna (hijau/merah) **selalu** didampingi oleh simbol teks (`+` / `-`) atau ikon agar tetap ramah bagi pengguna buta warna.
   * Pastikan indikator fokus keyboard (`focus-visible:ring-2`) terlihat jelas pada setiap elemen interaktif.