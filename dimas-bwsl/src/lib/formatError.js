export function formatDatabaseError(err) {
  const rawMessage = `${err?.message || ''} ${err?.details || ''} ${err?.code || ''}`.toLowerCase()

  if (rawMessage.includes('timeout') || rawMessage.includes('canceling statement')) {
    return 'Pencarian membutuhkan waktu terlalu lama karena data sangat banyak. Pilih Kecamatan/Desa terlebih dahulu atau ketik nama yang lebih lengkap.'
  }

  if (rawMessage.includes('failed to fetch') || rawMessage.includes('network')) {
    return 'Koneksi jaringan terputus atau tidak stabil. Periksa koneksi internet Anda lalu coba cari kembali.'
  }

  if (rawMessage.includes('jwt') || rawMessage.includes('session') || err?.status === 401) {
    return 'Sesi login Anda telah berakhir. Silakan muat ulang halaman atau login kembali.'
  }

  return 'Terjadi kendala saat mengambil data dari server. Silakan coba beberapa saat lagi.'
}