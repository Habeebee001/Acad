'use client';
import { useState } from 'react';
export default function StorageCheck() {
  const [busy, setBusy] = useState(false), [result, setResult] = useState<any>(null);
  async function check() {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/storage', { signal: AbortSignal.timeout(15000) });
      const data = await response.json();
      setResult(response.ok ? data : { error: data.error || 'Storage check failed' });
    } catch { setResult({ error: 'Storage check could not finish. Try again.' }); }
    finally { setBusy(false); }
  }
  return <section className="card p-5 mt-6"><h2 className="font-semibold">Private file storage</h2><p className="text-sm text-gray-500 mt-2">Read-only bucket connection check. No file contents or credentials are displayed.</p><button disabled={busy} onClick={check} className="btn-outline mt-3">{busy ? 'Checking storage…' : 'Check storage connection'}</button>{result && <div role="status" className="mt-3 text-sm space-y-2"><p>{result.error || result.code}</p>{result.missing?.length > 0 && <p>Missing settings: {result.missing.join(', ')}</p>}{result.endpointValid === false && <p>Use an HTTPS S3 account endpoint without a bucket path, query or credentials.</p>}<p>{result.browserUpload}</p><p>{result.scanning}</p></div>}</section>;
}
