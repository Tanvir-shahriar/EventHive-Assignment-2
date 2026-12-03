import app from './app.js';
import config from './config/index.js';
import { ensureDB } from './db/index.js';

export const main = async () => {
    await ensureDB();
    app.listen(config.port, () => {
        console.log(`App is running on port ${config.port}`);
    });
};

if (!process.env.VERCEL) {
    void main();
}

export default app;
