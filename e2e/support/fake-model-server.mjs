// Starts the e2e fake model server (see fake-model.mjs). Playwright launches
// this as a web server during `npm run test:e2e`; it is never part of the app.
import { startFakeModelServer } from "./fake-model.mjs";

const port = Number(process.env.FAKE_MODEL_PORT ?? 3124);
await startFakeModelServer(port);
console.log(`Fake model server listening on http://127.0.0.1:${port}`);
