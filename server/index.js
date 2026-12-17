import { createApp } from './app.js';
import { serverConfig } from './config.js';
import { createPool } from './db.js';

const config = serverConfig();
const pool = createPool();

const server = createApp({ pool, ...config }).listen(config.port, (error) => {
  if (error) throw error;
  console.log(`PokerTracker listening on http://localhost:${config.port}`);
});

function shutDown() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  server.closeIdleConnections();
}
process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);
