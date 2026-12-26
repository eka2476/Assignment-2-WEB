const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const sampleId = 'f4f6391d-92b2-4b4e-b023-fac1b9364148';
const missingId = '00000000-0000-0000-0000-000000000000';
let tempDirectory;
let dataFile;
let app;
let server;
let baseUrl;
let seed;

async function startServer() {
    server = await new Promise((resolve, reject) => {
        const running = app.listen(0, '127.0.0.1', () => resolve(running));
        running.once('error', reject);
    });
    baseUrl = 'http://127.0.0.1:' + server.address().port;
}

async function stopServer() {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        });
        server = null;
    }
}

before(async () => {
    tempDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'contacts-a2-'));
    dataFile = path.join(tempDirectory, 'contacts.json');
    seed = await fs.readFile(path.join(__dirname, '../data/contacts.json'), 'utf8');
    await fs.writeFile(dataFile, seed);
    process.env.CONTACTS_FILE = dataFile;
    app = require('../src/app');
    await startServer();
});

after(async () => {
    await stopServer();
    delete process.env.CONTACTS_FILE;
    if (tempDirectory) {
        await fs.rm(tempDirectory, { recursive: true, force: true });
    }
});

async function request(method, endpoint, body, rawBody) {
    const options = { method };
    if (body !== undefined || rawBody !== undefined) {
        options.headers = { 'Content-Type': 'application/json' };
        options.body = rawBody !== undefined ? rawBody : JSON.stringify(body);
    }

    const response = await fetch(baseUrl + endpoint, options);
    const requestId = response.headers.get('x-request-id');
    assert.match(requestId, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    const text = await response.text();

    if (method !== 'HEAD' && response.status !== 204) {
        assert.match(response.headers.get('content-type'), /^application\/json; charset=utf-8$/i);
    }

    return { status: response.status, headers: response.headers, requestId,
        body: text ? JSON.parse(text) : null, text };
}

test('GET / returns student information and correct variant', async () => {
    const r = await request('GET', '/');
    assert.equal(r.status, 200);
    assert.equal(r.body.name, 'Khamza Yerkezhan');
    assert.equal(r.body.group, 'SE-2534');
    assert.equal(r.body.variant, 8);
    assert.equal(r.body.resource, 'Contacts');
    assert.ok(r.body.endpoints.includes('PATCH /api/contacts/:id'));
    const next = await request('GET', '/');
    assert.notEqual(r.requestId, next.requestId);
});

test('list endpoint returns five contacts and case-insensitive exact filtering', async () => {
    const list = await request('GET', '/api/contacts');
    assert.equal(list.status, 200);
    assert.equal(list.body.count, 5);
    assert.equal(list.body.data.length, 5);

    const filtered = await request('GET', '/api/contacts?group=FAMILY');
    assert.equal(filtered.status, 200);
    assert.equal(filtered.body.count, 2);
    assert.ok(filtered.body.data.every(c => c.group === 'family'));

    const exact = await request('GET', '/api/contacts?group=fam');
    assert.equal(exact.body.count, 0);
    assert.deepEqual(exact.body.data, []);
});

test('GET a record by its route parameter and missing record', async () => {
    const r = await request('GET', '/api/contacts/' + sampleId);
    assert.equal(r.status, 200);
    assert.equal(r.body.data.id, sampleId);

    const missing = await request('GET', '/api/contacts/' + missingId);
    assert.equal(missing.status, 404);
    assert.equal(missing.body.error.message, 'Contact not found');
});

test('POST, persistent restart, PUT, PATCH and DELETE lifecycle', async () => {
    const created = await request('POST', '/api/contacts', {
        name: 'Test Contact', email: 'test@example.com', phone: '123', group: 'friends',
        id: 'client-id', createdAt: 'invalid', updatedAt: 'invalid', extra: true
    });
    assert.equal(created.status, 201);
    const c = created.body.data;
    assert.notEqual(c.id, 'client-id');
    assert.ok(!Number.isNaN(Date.parse(c.createdAt)));
    assert.equal(c.createdAt, c.updatedAt);
    assert.equal(c.extra, undefined);
    assert.equal(created.headers.get('location'), '/api/contacts/' + c.id);
    const saved = JSON.parse(await fs.readFile(dataFile, 'utf8'));
    assert.ok(saved.some(contact => contact.id === c.id));

    await stopServer();
    await startServer();
    const persisted = await request('GET', '/api/contacts/' + c.id);
    assert.equal(persisted.status, 200);
    assert.equal(persisted.body.data.name, 'Test Contact');

    const replaced = await request('PUT', '/api/contacts/' + c.id, {
        name: 'Replacement', email: 'replacement@example.com', group: 'work',
        id: 'bad-id', createdAt: 'bad-date'
    });
    assert.equal(replaced.status, 200);
    assert.equal(replaced.body.data.id, c.id);
    assert.equal(replaced.body.data.createdAt, c.createdAt);
    assert.equal(replaced.body.data.phone, undefined);
    assert.equal(replaced.body.data.group, 'work');

    const patched = await request('PATCH', '/api/contacts/' + c.id, { group: 'family' });
    assert.equal(patched.status, 200);
    assert.equal(patched.body.data.name, 'Replacement');
    assert.equal(patched.body.data.email, 'replacement@example.com');
    assert.equal(patched.body.data.group, 'family');

    const deleted = await request('DELETE', '/api/contacts/' + c.id);
    assert.equal(deleted.status, 204);
    assert.equal(deleted.text, '');
    const missing = await request('GET', '/api/contacts/' + c.id);
    assert.equal(missing.status, 404);
    const secondDelete = await request('DELETE', '/api/contacts/' + c.id);
    assert.equal(secondDelete.status, 404);
});

test('reusable validation lists every problem and validates before searching ID', async () => {
    const invalid = await request('POST', '/api/contacts', {
        name: ' ', email: 'not-email', phone: 123, group: 'other'
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.message, 'Validation failed');
    assert.deepEqual(invalid.body.error.details, [
        'name must be a non-empty string',
        'email must be a string containing @',
        'phone must be a string',
        'group must be one of: family, friends, work'
    ]);
    const missingFields = await request('PUT', '/api/contacts/' + missingId, {});
    assert.equal(missingFields.status, 400);
    assert.deepEqual(missingFields.body.error.details, ['name is required', 'email is required']);

    const invalidPatch = await request('PATCH', '/api/contacts/' + missingId, { group: 'bad' });
    assert.equal(invalidPatch.status, 400);
    const validPatchMissing = await request('PATCH', '/api/contacts/' + missingId, { group: 'work' });
    assert.equal(validPatchMissing.status, 404);
    const validPutMissing = await request('PUT', '/api/contacts/' + missingId, { name: 'A', email: 'a@b' });
    assert.equal(validPutMissing.status, 404);

    const invalidBody = await request('POST', '/api/contacts', []);
    assert.equal(invalidBody.status, 400);
    assert.deepEqual(invalidBody.body.error.details, ['Body must be a JSON object']);
    const nullBody = await request('POST', '/api/contacts', null);
    assert.equal(nullBody.status, 400);
});

test('malformed JSON is 400 with request ID and no stack', async () => {
    const r = await request('POST', '/api/contacts', undefined, '{"name":');
    assert.equal(r.status, 400);
    assert.deepEqual(r.body, { error: { status: 400, message: 'Invalid JSON in request body' } });
});

test('unsupported methods return 405 and correct Allow header', async () => {
    const tests = [
        ['POST', '/', 'GET'],
        ['PUT', '/api/contacts', 'GET, POST'],
        ['OPTIONS', '/api/contacts', 'GET, POST'],
        ['POST', '/api/contacts/' + sampleId, 'GET, PUT, PATCH, DELETE'],
        ['HEAD', '/api/contacts/' + sampleId, 'GET, PUT, PATCH, DELETE']
    ];
    for (const [method, route, allowed] of tests) {
        const r = await request(method, route);
        assert.equal(r.status, 405);
        assert.equal(r.headers.get('allow'), allowed);
        if (method !== 'HEAD') {
            assert.equal(r.body.error.message, 'Method not allowed');
        }
    }
});

test('unknown routes return JSON 404', async () => {
    for (const endpoint of ['/unknown', '/api/contacts/a/b', '/api/unknown']) {
        const r = await request('GET', endpoint);
        assert.equal(r.status, 404);
        assert.equal(r.body.error.message, 'Route not found');
    }
});

test('async model failure reaches centralized handler; server recovers', async () => {
    await fs.writeFile(dataFile, '{broken data', 'utf8');
    try {
        const r = await request('GET', '/api/contacts');
        assert.equal(r.status, 500);
        assert.deepEqual(r.body, {
            error: { status: 500, message: 'Internal server error', requestId: r.requestId }
        });
    } finally {
        await fs.writeFile(dataFile, seed, 'utf8');
    }

    const recovered = await request('GET', '/api/contacts');
    assert.equal(recovered.status, 200);
    assert.equal(recovered.body.count, 5);
});

test('missing data file is created with an empty array', async () => {
    await fs.unlink(dataFile);
    try {
        const r = await request('GET', '/api/contacts');
        assert.equal(r.status, 200);
        assert.deepEqual(r.body, { count: 0, data: [] });
        assert.deepEqual(JSON.parse(await fs.readFile(dataFile, 'utf8')), []);
    } finally {
        await fs.writeFile(dataFile, seed);
    }
});

test('concurrent writes do not lose contacts', async () => {
    const results = await Promise.all([
        request('POST', '/api/contacts', { name: 'First', email: 'first@example.com' }),
        request('POST', '/api/contacts', { name: 'Second', email: 'second@example.com' })
    ]);
    for (const r of results) {
        assert.equal(r.status, 201);
    }
    const r = await request('GET', '/api/contacts');
    assert.equal(r.body.count, 7);
    assert.equal(r.body.data.filter(x => ['First', 'Second'].includes(x.name)).length, 2);
    for (const result of results) {
        await request('DELETE', '/api/contacts/' + result.body.data.id);
    }
});
