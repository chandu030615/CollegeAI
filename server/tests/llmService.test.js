const test = require('node:test');
const assert = require('node:assert/strict');
const { generateAnswer } = require('../src/services/llmService');

test('fallback gives a concise answer with a document and page citation', async () => {
  const answer = await generateAnswer('When is the tuition fee payment deadline?', [
    {
      content: 'All undergraduate semester tuition fees must be submitted before September 15th every academic year. Late fee payments incur a penalty of $50 per week.',
      documentTitle: 'Official Academic Handbook 2026',
      pageNumber: 4,
      similarity: 0.91
    }
  ]);

  assert.match(answer, /September 15th/);
  assert.match(answer, /\[Source: Official Academic Handbook 2026, p\. 4\]/);
  assert.ok(answer.length < 300, 'fallback answer should stay concise');
});

test('fallback cites the chunk most relevant to the question', async () => {
  const answer = await generateAnswer('What time do hostel gates close?', [
    {
      content: 'Semester tuition fees are due before September 15th.',
      documentTitle: 'Academic Handbook',
      pageNumber: 2,
      similarity: 0.95
    },
    {
      content: 'Main hostel gates close at 10:00 PM on weekdays.',
      documentTitle: 'Hostel Rules',
      pageNumber: 7,
      similarity: 0.78
    }
  ]);

  assert.match(answer, /10:00 PM/);
  assert.match(answer, /\[Source: Hostel Rules, p\. 7\]/);
});

test('fee payment deadline wording returns the payment date, not a fee amount fallback', async () => {
  const answer = await generateAnswer('What is the fee payment deadline for this semester?', [
    {
      content: 'Students must pay the semester fee by August 18, 2026. A late payment charge of INR 500 applies after August 20, 2026.',
      documentTitle: 'CollegeAI Demo Academic Guide',
      pageNumber: 1,
      similarity: 0.52
    }
  ]);

  assert.match(answer, /August 18, 2026/);
  assert.doesNotMatch(answer, /could not find sufficient information/i);
  assert.match(answer, /\[Source: CollegeAI Demo Academic Guide, p\. 1\]/);
});

test('payment date question does not use an unrelated scholarship deadline', async () => {
  const answer = await generateAnswer('When must students pay the semester fee?', [
    {
      content: 'Applications for the Campus Merit Award must be submitted by September 5, 2026.',
      documentTitle: 'CollegeAI Demo Academic Guide',
      pageNumber: 2,
      similarity: 0.12
    }
  ]);

  assert.match(answer, /could not find sufficient information/i);
  assert.doesNotMatch(answer, /September 5, 2026/);
});
