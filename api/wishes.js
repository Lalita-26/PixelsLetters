import { makeWishHandler } from '../server/wishes.js';
import { redisStore } from '../server/redis.js';

const store = {
  save: (...args) => redisStore(process.env).save(...args),
  list: (...args) => redisStore(process.env).list(...args),
};

export default { fetch: makeWishHandler(process.env, store) };
