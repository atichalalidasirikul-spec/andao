export function json(status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function runEngine(request, calculate) {
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });
  let input;
  try {
    input = await request.json();
  } catch {
    return json(400, { error: 'ข้อมูลคำขอไม่ถูกต้อง', code: 'InvalidJson' });
  }
  try {
    return json(200, await calculate(input));
  } catch (error) {
    const status = Number.isInteger(error.statusCode) ? error.statusCode : 500;
    return json(status, {
      error: status < 500 ? error.message : status === 503 ? error.message : 'การคำนวณไม่สำเร็จ',
      code: error.name || 'EngineError',
    });
  }
}

export async function readStatus() {
  let swissReady = false;
  let swissVersion = null;
  try {
    const { getSwissEphemeris } = await import('./engines/swiss.mjs');
    const swiss = await getSwissEphemeris();
    swissReady = true;
    swissVersion = swiss.version?.() || '3.00.00';
  } catch { /* status returns explicit dependency state */ }
  const missing = [];
  if (!process.env.ANDAO_INVITE_CODES) missing.push('ANDAO_INVITE_CODES');
  if (!process.env.ANDAO_READING_SECRET || process.env.ANDAO_READING_SECRET.length < 32) missing.push('ANDAO_READING_SECRET');
  return {
    product: 'AnDao',
    beta: {
      mode: 'free_invite_only',
      payments: 'not_offered_in_beta',
      reading: 'natal_overview',
      tarotOrientation: 'upright_only',
      state: !swissReady ? 'dependency_required' : missing.length ? 'setup_required' : 'ready',
      setupMissing: missing,
      fullReadingWriter: process.env.ANTHROPIC_API_KEY && (process.env.ANDAO_LOCAL_STORE || process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) ? 'available' : 'not_configured',
    },
    channels: {
      line: { state: process.env.LINE_CHANNEL_ACCESS_TOKEN ? 'configured' : 'not_configured' },
      voice: { state: process.env.ELEVENLABS_API_KEY ? 'configured' : 'not_configured' },
    },
    engines: {
      western: { state: swissReady ? 'ready' : 'dependency_required', label: 'Western chart engine', version: swissVersion },
      thai: { state: swissReady ? 'provisional' : 'dependency_required', label: 'Thai astrology engine', methodology: 'THAI_LAHIRI_V1', validationStatus: 'PROVISIONAL', version: swissVersion },
      tarot: { state: 'ready', label: 'Tarot draw engine', deckVersion: 'NAVA_REFLECTION_TAROT_V1' },
    },
  };
}
