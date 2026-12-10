import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createIsolatedDatabase } from './isolated-db.mjs';
import { seedAnalyticsDemo } from './analytics-fixtures.mjs';
import { demoCover } from '../src/lib/demo-catalogue.mjs';

const port = Number(process.argv[2] || 3100);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid preview port.');
const { db, directory } = await createIsolatedDatabase({ seed: true });
await seedAnalyticsDemo(db);
const demoRows = (await db.query(`select slug, title, authorship from books where cover is null order by sort`)).rows;
for (let i = 0; i < demoRows.length; i++) {
  const row = demoRows[i];
  await db.query(`update books set cover = $1 where slug = $2`, [demoCover(row.title, row.authorship || 'TallySync', i), row.slug]);
}
const demoBanners = [
  ['demo-banner-1', '/banners/gst-automation.svg'],
  ['demo-banner-2', '/banners/whatsapp-tally.svg'],
  ['demo-banner-3', '/banners/mega-sale-promo.svg'],
];
for (const [id, img] of demoBanners) {
  await db.query(`update content_modules set image_url = $1 where id = $2 and image_url is null`, [img, id]);
}
await db.close();
const adminToken = process.env.ADMIN_TOKEN || randomBytes(32).toString('hex');
if (!/^[a-f0-9]{64}$/.test(adminToken)) throw new Error('ADMIN_TOKEN for the preview must be 64 lowercase hex characters.');
const preview = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--port', String(port), ...(process.env.PREVIEW_WEBPACK ? ['--webpack'] : [])], {
  stdio: 'inherit', env: { ...process.env,
    PGLITE_DATABASE_DIR: directory, DATABASE_URL: '', AUTH_SECRET: randomBytes(32).toString('hex'),
    NEXT_PUBLIC_SITE_URL: `http://localhost:${port}`, NEXT_PUBLIC_STORE_NAME: 'tallysync',
    COMMERCE_ENABLED: 'true', ALLOW_DEV_CHECKOUT: 'true', ALLOW_PREVIEW_CHECKOUT: 'true', ADMIN_TOKEN: adminToken, ADMIN_EMAIL: process.env.ADMIN_EMAIL || 'admin@preview.test', ADMIN_PASSWORD: '', GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '',
    RAZORPAY_KEY_ID: '', RAZORPAY_KEY_SECRET: '', RAZORPAY_WEBHOOK_SECRET: '',
    RESEND_API_KEY: '', MAIL_FROM: '', BLOB_READ_WRITE_TOKEN: '', CRON_SECRET: '', DOWNLOAD_SECRET: randomBytes(32).toString('hex'),
  },
});
console.log(`Isolated preview: http://localhost:${port}. Dev checkout is enabled; real payments and outbound email are disabled.`);
console.log(`Admin sign-in (this run only): ${process.env.ADMIN_EMAIL || 'admin@preview.test'} / token ${adminToken}  ->  http://localhost:${port}/admin/login`);
console.log('Sign-in links are printed in this terminal because email is disabled.');
process.on('SIGINT', () => preview.kill('SIGINT'));
preview.on('exit', code => process.exit(code ?? 0));
