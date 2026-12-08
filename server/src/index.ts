import { createApp } from './app.js';
import { gameConfig, port } from './config.js';
import { exactRtp } from './game/rtp.js';
import type { Store } from './store.js';

const store: Store = new Map();
const app = createApp(store, gameConfig);

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port} (RTP ${(exactRtp().rtp * 100).toFixed(2)}%)`);
});
