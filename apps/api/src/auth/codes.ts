import { createHmac, randomInt } from 'node:crypto';
import type { Redis } from '../redis.js';
import type { Mailer, CodeEmail } from '../mailer.js';
import { AppError } from '../errors.js';

type Purpose = CodeEmail['purpose'];
const lifetime = 300;
const attempts = 5;
// Check and consume atomically, including concurrent submissions on different API instances.
const verify = `
local expected=redis.call('HGET',KEYS[1],'digest')
if not expected then return 0 end
if expected==ARGV[1] then redis.call('DEL',KEYS[1]); return 1 end
if redis.call('HINCRBY',KEYS[1],'tries',1)>=tonumber(ARGV[2]) then redis.call('DEL',KEYS[1]) end
return 0`;

export function emailCodes(redis: Redis, secret: string, mailer: Mailer) {
  const mac = (...parts: string[]) =>
    createHmac('sha256', secret)
      .update(JSON.stringify(['flagflow-email-v1', ...parts]))
      .digest('hex');
  const invalid = () =>
    new AppError(400, 'INVALID_CODE', 'Incorrect or expired code. Request a new code if needed.');
  return {
    invalid,
    async send(email: string, purpose: Purpose, binding = '') {
      const key = 'ff:code:' + mac(purpose, email);
      const code = randomInt(1000000).toString().padStart(6, '0');
      const digest = mac(purpose, email, binding, code);
      const ok = await redis.eval(
        `
 if not redis.call('SET',KEYS[2],'1','EX',60,'NX') then return 0 end
 redis.call('HSET',KEYS[1],'digest',ARGV[1],'tries',0)
 redis.call('EXPIRE',KEYS[1],ARGV[2])
 return 1`,
        2,
        key,
        key + ':cooldown',
        digest,
        lifetime,
      );
      if (!ok) throw new AppError(429, 'CODE_COOLDOWN', 'Wait one minute before requesting another code.');
      try {
        await mailer.sendCode({ to: email, code, purpose });
      } catch {
        await redis.eval(
          "if redis.call('HGET',KEYS[1],'digest')==ARGV[1] then return redis.call('DEL',KEYS[1]) end return 0",
          1,
          key,
          digest,
        );
        throw new AppError(503, 'EMAIL_FAILED', 'Could not send your code. Try again in one minute.');
      }
    },
    async consume(email: string, purpose: Purpose, code: string, binding = '') {
      const valid = await redis.eval(
        verify,
        1,
        'ff:code:' + mac(purpose, email),
        mac(purpose, email, binding, code),
        attempts,
      );
      if (!valid) throw invalid();
    },
  };
}
