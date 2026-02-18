import dotenv from 'dotenv';
import { AppConfig } from '../types';

dotenv.config();

export const config: AppConfig = {
  port: parseInt(process.env.PORT || '3001', 10),
  pinActivationMinutes: parseInt(process.env.PIN_ACTIVATION_MINUTES || '15', 10),
  pinValidityMinutes: parseInt(process.env.PIN_VALIDITY_MINUTES || '15', 10),
  queueThresholdSeconds: parseInt(process.env.QUEUE_THRESHOLD_SECONDS || '180', 10),
  queueExtensionMinutes: parseInt(process.env.QUEUE_EXTENSION_MINUTES || '3', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379'
};

// Validate required environment variables
if (!config.databaseUrl) {
  throw new Error('DATABASE_URL environment variable is required');
}
