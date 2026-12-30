import express from 'express';
import { getInitializedApp } from './src/bootstrap.js';

const handlerApp = express();

handlerApp.use(async (req, res, next) => {
  try {
    const app = await getInitializedApp();
    return app(req, res, next);
  } catch (err) {
    const msg = String(err?.message || '');
    console.error('[SkillBoard Vercel Init Error]', msg);
    if (/DATABASE_URL|JWT_SECRET|must be set/i.test(msg)) {
      return res.status(500).json({ message: 'Server configuration error. Check DATABASE_URL and JWT_SECRET.' });
    }
    return res.status(503).json({ message: 'Database is temporarily busy. Please retry in a moment.' });
  }
});

export default handlerApp;
