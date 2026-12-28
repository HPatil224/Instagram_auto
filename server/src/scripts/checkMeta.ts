import dns from 'node:dns';
import { loadEnv } from '../config/env.js';
import { MetaGraphClient } from '../services/meta/client.js';

async function main() {
  dns.setDefaultResultOrder('ipv4first');
  const env = loadEnv();
  if (!env.META_IG_USER_ID || !env.META_PAGE_ID || !env.META_ACCESS_TOKEN) {
    console.error('Missing META_IG_USER_ID, META_PAGE_ID, or META_ACCESS_TOKEN in .env');
    process.exit(1);
  }

  const client = new MetaGraphClient();
  const profile = await client.getIgProfile(env.META_IG_USER_ID);
  console.log('IG Profile check:', profile.status, profile.ok ? profile.data : profile.error);

  const sub = await client.subscribePageToApp(env.META_PAGE_ID);
  console.log('Page subscribed_apps:', sub.status, sub.ok ? sub.data : sub.error);
}

main().catch((err) => {
  console.error('Meta check failed:', err);
  process.exit(1);
});
