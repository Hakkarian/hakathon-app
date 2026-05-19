import { Request, Response, NextFunction } from 'express';
import { AppError } from './errors';
import logger from '../config/logger';

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      statusCode: err.statusCode,
    });
    return;
  }

  logger.error('Unhandled error:', err);

  res.status(500).json({
    error: 'Internal server error',
    statusCode: 500,
  });
};