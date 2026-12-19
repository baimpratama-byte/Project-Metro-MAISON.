import { createApp } from './app.js';
import { db } from './db.js';

if (!process.env.SESSION_SECRET) {
  throw new Error('SESSION_SECRET wajib disetel sebelum server dijalankan');
}

const app = createApp({ database: db });
const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => {
  console.log(`Server jalan di http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => {
      await db.end();
      process.exit(0);
    });
  });
}
