export async function getHealth({ baseUrl = '/api/v1' } = {}) {
  try {
    const response = await fetch(baseUrl.replace(/\/$/, '') + '/health', {
      signal: AbortSignal.timeout(10000)
    });
    const health = await response.json();
    if (!health?.database) throw new Error('Invalid health response');
    return { backend: 'online', database: health.database === 'UP' ? 'online' : 'offline' };
  } catch {
    return { backend: 'unavailable', database: 'unknown' };
  }
}
