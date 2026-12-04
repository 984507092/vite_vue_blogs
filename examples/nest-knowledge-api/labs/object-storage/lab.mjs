import assert from 'node:assert/strict';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const online = process.env.STORAGE_ONLINE === 'true';
const client = new S3Client({
  region: process.env.STORAGE_REGION ?? 'us-east-1',
  endpoint: process.env.STORAGE_ENDPOINT ?? 'https://storage.example.invalid',
  forcePathStyle: true,
  credentials: {
    accessKeyId: process.env.STORAGE_ACCESS_KEY ?? 'offline-fixture-access-key',
    secretAccessKey: process.env.STORAGE_SECRET_KEY ?? 'offline-fixture-secret-key-only-for-local-signing',
  },
});
const key = 'tenants/team-a/uploads/lesson.txt';
const command = new PutObjectCommand({ Bucket: process.env.STORAGE_BUCKET ?? 'lesson-bucket', Key: key, ContentType: 'text/plain' });
try {
  const signed = await getSignedUrl(client, command, { expiresIn: 60 });
  const parsed = new URL(signed);
  assert.equal(parsed.searchParams.get('X-Amz-Expires'), '60');
  assert.ok(parsed.pathname.endsWith(key));
  console.log('local presign format and 60-second lifetime passed; URL is a bearer credential and is not logged');
  if (online) {
    if (!process.env.STORAGE_ENDPOINT || !process.env.STORAGE_ACCESS_KEY || !process.env.STORAGE_SECRET_KEY || !process.env.STORAGE_BUCKET) throw new Error('online mode needs explicit storage configuration');
    const response = await fetch(signed, { method: 'PUT', headers: { 'content-type': 'text/plain' }, body: 'object storage lesson' });
    if (!response.ok) throw new Error(`upload failed HTTP ${response.status}`);
    console.log('authorized online PUT succeeded');
  }
} finally { client.destroy(); }
