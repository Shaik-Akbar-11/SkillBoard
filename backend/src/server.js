import { env } from './config/env.js';
import { getInitializedApp } from './bootstrap.js';

async function start() {
  const app = await getInitializedApp();
  console.log(`Connected to MongoDB database "${env.mongoDatabase}"`);
  app.listen(env.port, () => {
    console.log(`SkillBoard Node/Express API listening on http://localhost:${env.port}`);
  });
}

start().catch(err => {
  console.error('Failed to start SkillBoard server:', err.message);
  process.exit(1);
});
