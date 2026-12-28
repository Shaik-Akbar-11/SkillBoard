import express from 'express';
import { getInitializedApp } from './src/bootstrap.js';

const handlerApp = express();

handlerApp.use(async (req, res, next) => {
  try {
    const app = await getInitializedApp();
    return app(req, res, next);
  } catch (err) {
    console.error('[SkillBoard Vercel Init Error]', err.message);
    return res.status(500).json({ message: 'Server configuration error. Check DATABASE_URL and JWT_SECRET.' });
  }
});

export default handlerApp;
