import 'dotenv/config';
import { createApp } from './app.js';

for (const key of ['DB_USER', 'DB_NAME', 'JWT_SECRET']) {
  if (!process.env[key]) {
    console.error(`${key} is missing in server/.env (copy .env.example to .env and fill it in)`);
    process.exit(1);
  }
}
const port = Number(process.env.PORT ?? 5000);
createApp().listen(port, () => console.log(`API running on http://localhost:${port}`));
