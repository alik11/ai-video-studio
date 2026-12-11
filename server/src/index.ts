import { createApp } from './app.js';
import { config } from './config.js';
import { startWorker } from './worker.js';

const app = await createApp();
const server = app.listen(config.port, () => {
  console.log(`AI Video Studio API http://localhost:${config.port} (${config.nodeEnv})`);
  console.log(`Video sağlayıcı: ${config.replicateToken ? 'Replicate bağlı' : 'YAPILANDIRILMADI'}`);
});
startWorker();

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
