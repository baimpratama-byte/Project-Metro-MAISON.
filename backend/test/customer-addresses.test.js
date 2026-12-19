import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import test from 'node:test';
import { createAddressRouter } from '../addresses.js';

class AddressDatabase {
  constructor() {
    this.addresses = [];
    this.nextId = 1;
  }

  async execute(sql, params = []) {
    const query = sql.replace(/\s+/g, ' ').trim();
    if (query.startsWith('SELECT id_address, nama_penerima')) {
      return [this.addresses.filter((item) => item.id_user === params[0]), []];
    }
    throw new Error(`Unexpected address SQL: ${query}`);
  }

  async getConnection() {
    let snapshot;
    return {
      beginTransaction: async () => { snapshot = structuredClone(this.addresses); },
      execute: async (sql, params = []) => {
        const query = sql.replace(/\s+/g, ' ').trim();
        if (query.startsWith('SELECT id_user FROM pengguna')) return [[{ id_user: params[0] }], []];
        if (query.startsWith('SELECT id_address FROM alamat_pelanggan')) {
          return [this.addresses.filter((item) => item.id_user === params[0]), []];
        }
        if (query.startsWith('UPDATE alamat_pelanggan SET is_default = 0')) {
          this.addresses
            .filter((item) => item.id_user === params[0])
            .forEach((item) => { item.is_default = 0; });
          return [{ affectedRows: 1 }, []];
        }
        if (query.startsWith('INSERT INTO alamat_pelanggan')) {
          const item = {
            id_address: this.nextId++,
            id_user: params[0],
            nama_penerima: params[1],
            no_telepon: params[2],
            alamat_lengkap: params[3],
            provinsi: params[4],
            kota: params[5],
            kecamatan: params[6],
            kode_pos: params[7],
            catatan: params[8],
            is_default: params[9],
          };
          this.addresses.push(item);
          return [{ insertId: item.id_address }, []];
        }
        if (query.startsWith('SELECT id_address, nama_penerima') && query.includes('WHERE id_address = ?')) {
          const item = this.addresses.find((address) =>
            address.id_address === params[0] && address.id_user === params[1]);
          return [[item].filter(Boolean), []];
        }
        throw new Error(`Unexpected transactional address SQL: ${query}`);
      },
      commit: async () => { snapshot = undefined; },
      rollback: async () => { if (snapshot) this.addresses = snapshot; },
      release: () => {},
    };
  }
}

function startServer(t, database) {
  const app = express();
  app.use(express.json());
  const customerAuth = (req, res, next) => {
    req.user = { id_user: 12, id_role: 4 };
    next();
  };
  app.use('/api/customer/addresses', createAddressRouter(database, {
    wajibLogin: customerAuth,
    wajibPelanggan: (req, res, next) => next(),
  }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  }));
  return once(server, 'listening').then(() => `http://127.0.0.1:${server.address().port}`);
}

const addressBody = {
  nama_penerima: 'Penerima Maison',
  no_telepon: '081234567890',
  alamat_lengkap: 'Jalan Contoh Nomor 1',
  provinsi: 'DKI Jakarta',
  kota: 'Jakarta Selatan',
  kecamatan: 'Kebayoran Baru',
  kode_pos: '12120',
};

test('customer addresses are listed and created using the existing schema', async (t) => {
  const database = new AddressDatabase();
  const baseUrl = await startServer(t, database);

  const invalid = await fetch(`${baseUrl}/api/customer/addresses`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...addressBody, id_user: 99 }),
  });
  assert.equal(invalid.status, 400);

  const created = await fetch(`${baseUrl}/api/customer/addresses`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(addressBody),
  });
  assert.equal(created.status, 201);
  const result = await created.json();
  assert.equal(result.address.is_default, 1);
  assert.equal(result.address.id_address, '1');

  const listed = await fetch(`${baseUrl}/api/customer/addresses`);
  assert.equal(listed.status, 200);
  assert.equal((await listed.json()).data.length, 1);
});
