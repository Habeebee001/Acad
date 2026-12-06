import { api, AfterDatabase } from '@/lib/api';
import { getSessionUser } from '@/lib/auth';
import { storage } from '@/lib/storage';
import { storageConfiguration, checkStorage } from '@/lib/storage-check';

export const GET = api(async () => {
  const user = await getSessionUser();
  if (!user || user.role !== 'ADMIN') return Response.json({ error: 'Admin only' }, { status: 403 });
  return new AfterDatabase(async () => {
    const config = storageConfiguration();
    const connection = config.configured ? await checkStorage(storage(), process.env.S3_BUCKET!) : { connected: false, code: 'STORAGE_NOT_CONFIGURED' };
    return Response.json({ ...config, ...connection, browserUpload: 'Requires a real browser PUT test; bucket access does not verify CORS or write permission.', scanning: 'Run npm run files:scan on a trusted ClamAV worker, or configure a trusted callback integration. Pending files cannot be shared.' });
  });
});
