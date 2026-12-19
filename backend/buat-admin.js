// Dipakai untuk membuat akun Admin pertama
import { db } from './db.js';
import { daftarUser } from './auth.js';

const [nama_lengkap, username, password] = process.argv.slice(2);

try {
  const hasil = await daftarUser({ nama_lengkap, username, password, id_role: 1 });
  console.log(hasil.message);
} finally {
  await db.end();
}
