import { HeadBucketCommand } from '@aws-sdk/client-s3';

export function storageConfiguration(env = process.env) {
  const required = ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const;
  const missing = required.filter(key => !env[key]?.trim());
  let endpointValid = true;
  if (env.S3_ENDPOINT) {
    try {
      const url = new URL(env.S3_ENDPOINT);
      endpointValid = url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash && (url.pathname === '/' || url.pathname === '');
    } catch { endpointValid = false; }
  }
  return { configured: missing.length === 0 && endpointValid, missing, endpointValid };
}

export async function checkStorage(client: { send: (command: HeadBucketCommand, options: { abortSignal: AbortSignal }) => Promise<unknown> }, bucket: string) {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }), { abortSignal: AbortSignal.timeout(5000) });
    return { connected: true, code: 'STORAGE_REACHABLE' };
  } catch (error: any) {
    const status = error?.$metadata?.httpStatusCode;
    return { connected: false, code: status === 401 || status === 403 ? 'STORAGE_ACCESS_DENIED' : status === 404 ? 'STORAGE_BUCKET_NOT_FOUND' : error?.name === 'AbortError' || error?.name === 'TimeoutError' ? 'STORAGE_TIMEOUT' : 'STORAGE_UNAVAILABLE' };
  }
}
