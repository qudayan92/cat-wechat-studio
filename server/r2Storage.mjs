import crypto from 'node:crypto';

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmac(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function encodeS3Path(bucket, key) {
  const parts = [bucket, ...key.split('/').filter(Boolean)].map((seg) =>
    encodeURIComponent(seg).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`),
  );
  return `/${parts.join('/')}`;
}

export function resolveR2Config(env = process.env) {
  const accountId = String(env.R2_ACCOUNT_ID || env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const rawEndpoint = String(env.R2_ENDPOINT || '').trim().replace(/\/+$/, '');
  const endpoint = rawEndpoint || (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');
  const accessKeyId = String(env.R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = String(env.R2_SECRET_ACCESS_KEY || '').trim();
  const bucket = String(env.R2_BUCKET || '').trim();
  const objectKey = String(env.R2_WORKSPACE_KEY || 'workspace.json').trim().replace(/^\/+/, '');

  const enabled = Boolean(endpoint && accessKeyId && secretAccessKey && bucket);
  return { enabled, endpoint, accessKeyId, secretAccessKey, bucket, objectKey };
}

export function buildSigV4Headers({
  method,
  endpoint,
  bucket,
  objectKey,
  accessKeyId,
  secretAccessKey,
  body = '',
  contentType,
  now = new Date(),
}) {
  const urlObj = new URL(endpoint);
  const host = urlObj.host;
  const canonicalUri = encodeS3Path(bucket, objectKey);
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const region = 'auto';
  const service = 's3';
  const payloadHash = sha256Hex(body);

  const headerPairs = [
    ['host', host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ];
  if (contentType) {
    headerPairs.unshift(['content-type', contentType]);
  }
  headerPairs.sort((a, b) => a[0].localeCompare(b[0]));

  const canonicalHeaders = headerPairs.map(([k, v]) => `${k}:${v}\n`).join('');
  const signedHeaders = headerPairs.map(([k]) => k).join(';');
  const canonicalRequest = [method, canonicalUri, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const headers = {
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (contentType) {
    headers['content-type'] = contentType;
  }

  return {
    url: `${endpoint}${canonicalUri}`,
    headers,
  };
}

export function createR2WorkspaceStore(config, fetchImpl = fetch) {
  return {
    async read() {
      const { url, headers } = buildSigV4Headers({
        method: 'GET',
        endpoint: config.endpoint,
        bucket: config.bucket,
        objectKey: config.objectKey,
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      });
      const res = await fetchImpl(url, { method: 'GET', headers });
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`R2 读取失败 (HTTP ${res.status}): ${text.slice(0, 200)}`);
      }
      const raw = await res.text();
      return raw ? JSON.parse(raw) : null;
    },

    async write(data) {
      const body = JSON.stringify(data, null, 2);
      const { url, headers } = buildSigV4Headers({
        method: 'PUT',
        endpoint: config.endpoint,
        bucket: config.bucket,
        objectKey: config.objectKey,
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
        body,
        contentType: 'application/json; charset=utf-8',
      });
      const res = await fetchImpl(url, { method: 'PUT', headers, body });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`R2 写入失败 (HTTP ${res.status}): ${text.slice(0, 200)}`);
      }
    },
  };
}
