const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const https = require('node:https');

const previousGeminiKey = process.env.GEMINI_API_KEY;
process.env.GEMINI_API_KEY = 'unit-test-gemini-key';
const { generateEmbedding } = require('../src/services/embeddingService');
if (previousGeminiKey === undefined) {
  delete process.env.GEMINI_API_KEY;
} else {
  process.env.GEMINI_API_KEY = previousGeminiKey;
}

test('Gemini embeddings use retrieval-query mode and the database vector size', async (t) => {
  const originalRequest = https.request;
  let capturedOptions;
  let capturedBody = '';

  https.request = (options, onResponse) => {
    capturedOptions = options;
    const request = new EventEmitter();
    request.write = (data) => { capturedBody += data; };
    request.end = () => {
      const response = new EventEmitter();
      response.statusCode = 200;
      onResponse(response);
      process.nextTick(() => {
        response.emit('data', Buffer.from(JSON.stringify({
          embedding: { values: new Array(1536).fill(0.25) }
        })));
        response.emit('end');
      });
    };
    return request;
  };
  t.after(() => { https.request = originalRequest; });

  const embedding = await generateEmbedding(
    'When is the semester fee due?',
    'RETRIEVAL_QUERY'
  );

  assert.equal(capturedOptions.hostname, 'generativelanguage.googleapis.com');
  assert.equal(capturedOptions.path, '/v1beta/models/gemini-embedding-001:embedContent');
  assert.equal(capturedOptions.headers['x-goog-api-key'], 'unit-test-gemini-key');
  assert.equal(embedding.length, 1536);
  assert.deepEqual(JSON.parse(capturedBody), {
    content: { parts: [{ text: 'When is the semester fee due?' }] },
    taskType: 'RETRIEVAL_QUERY',
    outputDimensionality: 1536
  });
});

test('Gemini API failures do not silently create incompatible fallback vectors', async (t) => {
  const originalRequest = https.request;

  https.request = (options, onResponse) => {
    const request = new EventEmitter();
    request.write = () => {};
    request.end = () => {
      const response = new EventEmitter();
      response.statusCode = 429;
      onResponse(response);
      process.nextTick(() => {
        response.emit('data', Buffer.from('{"error":{"message":"quota exceeded"}}'));
        response.emit('end');
      });
    };
    return request;
  };
  t.after(() => { https.request = originalRequest; });

  await assert.rejects(
    generateEmbedding('test document', 'RETRIEVAL_DOCUMENT'),
    /Gemini embeddings are unavailable/
  );
});
