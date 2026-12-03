import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';

const logFilePath = process.env.VERCEL ? path.join('/tmp', 'logger.txt') : 'logger.txt';

const logger = (req: Request, _res: Response, next: NextFunction) => {
    const log = `Method: ${req.method} | URL: ${req.path} | Time: ${new Date().toISOString()}\n`;

    fs.appendFile(logFilePath, log, (error) => {
        if (error) {
            console.error('Error writing request log:', error.message);
        }
    });

    next();
};

export default logger;
