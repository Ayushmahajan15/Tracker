// API tests using Node's built-in test runner (node:test) and Supertest.
// Run with: npm test
const { describe, it, before, after, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const createApp = require('../src/app');
const { Application } = require('../src/models/Application');

// Each test run gets its own throwaway MongoDB, so tests never touch real data.
let mongo;
const app = createApp();

before(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
  await Application.deleteMany({});
});

after(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const validApplication = {
  company: 'Acme Corp',
  role: 'Software Developer Intern',
  status: 'applied',
  location: 'Remote',
  jobUrl: 'https://acme.example/jobs/42',
  appliedDate: '2026-12-01',
  notes: 'Referred by a friend',
};

function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

const companies = (res) => res.body.data.map((a) => a.company);

describe('GET /api/health', () => {
  it('reports ok when the database is connected', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { status: 'ok' });
  });
});

describe('POST /api/applications', () => {
  it('creates an application and stores it in the database', async () => {
    const res = await request(app).post('/api/applications').send(validApplication);

    assert.equal(res.status, 201);
    assert.equal(res.body.data.company, 'Acme Corp');
    assert.equal(res.body.data.status, 'applied');

    const saved = await Application.findById(res.body.data._id);
    assert.ok(saved, 'document should exist in MongoDB');
    assert.equal(saved.role, 'Software Developer Intern');
  });

  it('applies defaults and trims whitespace', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ company: '  Globex  ', role: ' Backend Intern ' });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.company, 'Globex');
    assert.equal(res.body.data.role, 'Backend Intern');
    assert.equal(res.body.data.status, 'applied');
    assert.ok(res.body.data.appliedDate);
  });

  it('rejects missing required fields with a per-field message', async () => {
    const res = await request(app).post('/api/applications').send({});

    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Validation failed');
    assert.equal(res.body.error.details.company, 'Company is required');
    assert.equal(res.body.error.details.role, 'Role is required');
    assert.equal(await Application.countDocuments(), 0);
  });

  it('rejects an unknown status', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, status: 'ghosted' });

    assert.equal(res.status, 400);
    assert.match(res.body.error.details.status, /Status must be one of/);
  });

  it('rejects an invalid job URL', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, jobUrl: 'not a url' });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.details.jobUrl, 'Job URL must be a valid http(s) URL');
  });

  it('rejects a follow-up date before the applied date', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, followUpDate: '2026-11-01' });

    assert.equal(res.status, 400);
    assert.match(res.body.error.details.followUpDate, /cannot be before/);
  });

  it('rejects an unparseable date', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, appliedDate: 'yesterday-ish' });

    assert.equal(res.status, 400);
    assert.ok(res.body.error.details.appliedDate);
  });

  it('rejects text longer than the limit', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, notes: 'x'.repeat(2001) });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.details.notes, 'Notes must be at most 2000 characters');
  });

  it('ignores fields the client is not allowed to set', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, createdAt: '2000-01-01', isAdmin: true });

    assert.equal(res.status, 201);
    assert.equal(res.body.data.isAdmin, undefined);
    assert.notEqual(new Date(res.body.data.createdAt).getFullYear(), 2000);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set('Content-Type', 'application/json')
      .send('{"company": ');

    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Malformed JSON in request body');
  });
});

describe('GET /api/applications', () => {
  beforeEach(async () => {
    await Application.create([
      { company: 'Acme', role: 'Frontend Intern', status: 'applied', appliedDate: '2026-12-01' },
      { company: 'Globex', role: 'Backend Intern', status: 'interview', appliedDate: '2026-12-05' },
      { company: 'Initech', role: 'QA Intern', status: 'rejected', appliedDate: '2026-11-20' },
      { company: 'A.B. Labs', role: 'Data Intern', status: 'wishlist', appliedDate: '2026-12-10' },
    ]);
  });

  it('lists all applications newest first with pagination info', async () => {
    const res = await request(app).get('/api/applications');

    assert.equal(res.status, 200);
    assert.deepEqual(companies(res), ['A.B. Labs', 'Globex', 'Acme', 'Initech']);
    assert.deepEqual(res.body.pagination, { page: 1, limit: 20, total: 4, totalPages: 1 });
  });

  it('filters by status', async () => {
    const res = await request(app).get('/api/applications?status=interview');
    assert.deepEqual(companies(res), ['Globex']);
  });

  it('searches company, role and location case-insensitively', async () => {
    const res = await request(app).get('/api/applications?search=backend');
    assert.deepEqual(companies(res), ['Globex']);
  });

  it('treats regex characters in search as plain text', async () => {
    // Unescaped, "." would match any character.
    const res = await request(app).get('/api/applications?search=A.B.');
    assert.deepEqual(companies(res), ['A.B. Labs']);

    // Unescaped, "(" would be an invalid regex and crash the query.
    const bad = await request(app).get('/api/applications?search=(');
    assert.equal(bad.status, 200);
    assert.equal(bad.body.data.length, 0);
  });

  it('sorts by company name', async () => {
    const res = await request(app).get('/api/applications?sort=company');
    assert.deepEqual(companies(res), ['A.B. Labs', 'Acme', 'Globex', 'Initech']);
  });

  it('paginates', async () => {
    const res = await request(app).get('/api/applications?limit=3&page=2');
    assert.equal(res.body.data.length, 1);
    assert.deepEqual(res.body.pagination, { page: 2, limit: 3, total: 4, totalPages: 2 });
  });

  const invalidQueries = [
    ['status=unknown', /status must be one of/],
    ['sort=random', /sort must be one of/],
    ['page=0', /page must be a positive integer/],
    ['limit=abc', /limit must be a positive integer/],
    ['status=applied&status=offer', /must be given once/],
  ];
  for (const [query, message] of invalidQueries) {
    it(`rejects invalid query ${query}`, async () => {
      const res = await request(app).get(`/api/applications?${query}`);
      assert.equal(res.status, 400);
      assert.match(res.body.error.message, message);
    });
  }

  it('lists only open applications whose follow-up is due', async () => {
    await Application.create([
      { company: 'DueCo', role: 'Intern', status: 'applied', appliedDate: daysFromNow(-10), followUpDate: daysFromNow(-1) },
      { company: 'LaterCo', role: 'Intern', status: 'applied', appliedDate: daysFromNow(-10), followUpDate: daysFromNow(5) },
      { company: 'ClosedCo', role: 'Intern', status: 'rejected', appliedDate: daysFromNow(-10), followUpDate: daysFromNow(-1) },
    ]);

    const res = await request(app).get('/api/applications?followUpDue=true');
    assert.deepEqual(companies(res), ['DueCo']);

    // Combined with a status filter, both conditions must hold.
    const combined = await request(app).get('/api/applications?followUpDue=true&status=rejected');
    assert.equal(combined.body.data.length, 0);
  });
});

describe('GET /api/applications/stats', () => {
  it('counts applications per status, including zeros', async () => {
    await Application.create([
      { company: 'A', role: 'R', status: 'applied' },
      { company: 'B', role: 'R', status: 'applied' },
      { company: 'C', role: 'R', status: 'offer' },
      { company: 'D', role: 'R', status: 'applied', appliedDate: daysFromNow(-7), followUpDate: daysFromNow(-1) },
    ]);

    const res = await request(app).get('/api/applications/stats');

    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, {
      total: 4,
      byStatus: { wishlist: 0, applied: 3, interview: 0, offer: 1, rejected: 0 },
      followUpsDue: 1,
    });
  });
});

describe('single application routes', () => {
  let id;

  beforeEach(async () => {
    const created = await Application.create(validApplication);
    id = created._id.toString();
  });

  it('GET returns one application', async () => {
    const res = await request(app).get(`/api/applications/${id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.company, 'Acme Corp');
  });

  it('PATCH updates only the given fields', async () => {
    const res = await request(app).patch(`/api/applications/${id}`).send({ status: 'interview' });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'interview');
    assert.equal(res.body.data.company, 'Acme Corp');

    const saved = await Application.findById(id);
    assert.equal(saved.status, 'interview');
  });

  it('PATCH validates the merged document and leaves the record unchanged', async () => {
    const res = await request(app).patch(`/api/applications/${id}`).send({ company: '' });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.details.company, 'Company is required');

    const saved = await Application.findById(id);
    assert.equal(saved.company, 'Acme Corp');
  });

  it('PATCH can clear the follow-up date with null', async () => {
    await Application.findByIdAndUpdate(id, { followUpDate: '2026-12-15' });
    const res = await request(app).patch(`/api/applications/${id}`).send({ followUpDate: null });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.followUpDate, null);
  });

  it('PATCH with no editable fields is rejected', async () => {
    const res = await request(app).patch(`/api/applications/${id}`).send({ foo: 'bar' });
    assert.equal(res.status, 400);
    assert.match(res.body.error.message, /Provide at least one of/);
  });

  it('DELETE removes the application', async () => {
    const res = await request(app).delete(`/api/applications/${id}`);
    assert.equal(res.status, 204);
    assert.equal(await Application.findById(id), null);
  });

  for (const method of ['get', 'patch', 'delete']) {
    it(`${method.toUpperCase()} returns 404 for an id that does not exist`, async () => {
      const missingId = new mongoose.Types.ObjectId().toString();
      const res = await request(app)[method](`/api/applications/${missingId}`).send({ status: 'offer' });
      assert.equal(res.status, 404);
      assert.equal(res.body.error.message, 'Application not found');
    });
  }

  it('returns 400 for a malformed id', async () => {
    const res = await request(app).get('/api/applications/not-an-id');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Invalid id: not-an-id');
  });
});

describe('unknown routes', () => {
  it('return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.match(res.body.error.message, /Route not found/);
  });
});
