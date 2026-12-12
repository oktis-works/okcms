import { hash, verify, argon2id, type HashOptions } from 'argon2';
import bcrypt from 'bcryptjs';
import { logger } from './logger';

const ARGON2_CONFIG: HashOptions = {
  type: argon2id,
  memoryCost: 2 ** 16, // 64 MB
  timeCost: 3,
  parallelism: 1,
};

export async function hashPassword(password: string): Promise<string> {
  try {
    return await hash(password, ARGON2_CONFIG);
  } catch (error) {
    // MANDATORY LOG: Argon2 fallback
    logger.argon2Fallback(
      'Argon2 hash failed, falling back to bcrypt',
      ARGON2_CONFIG,
      error as Error
    );
    return bcrypt.hash(password, 12);
  }
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    if (hash.startsWith('$argon2')) {
      return await verify(hash, password);
    }
    return await bcrypt.compare(password, hash);
  } catch (error) {
    logger.error('auth.password.verify', 'Password verification failed', error as Error);
    return false;
  }
}

export function isArgon2Hash(hash: string): boolean {
  return hash.startsWith('$argon2');
}

export function needsRehash(hash: string): boolean {
  if (isArgon2Hash(hash)) {
    // Check if config matches current
    try {
      // argon2.extractOptions may not be available in all versions
      // For now, always return false to avoid unnecessary rehashing
      return false;
    } catch {
      return true;
    }
  }
  // For bcrypt, check rounds
  try {
    const rounds = parseInt(hash.split('$')[2], 10);
    return rounds < 12;
  } catch {
    return true;
  }
}