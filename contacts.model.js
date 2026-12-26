const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');

const filePath = process.env.CONTACTS_FILE || path.join(__dirname, '../../data/contacts.json');
const fields = ['name', 'email', 'phone', 'group'];
const groups = ['family', 'friends', 'work'];

function validateContact(body, partial = false) {
    const errors = [];

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return ['Body must be a JSON object'];
    }

    if (Object.hasOwn(body, 'name')) {
        if (typeof body.name !== 'string' || body.name.trim() === '') {
            errors.push('name must be a non-empty string');
        }
    } else if (!partial) {
        errors.push('name is required');
    }

    if (Object.hasOwn(body, 'email')) {
        if (typeof body.email !== 'string' || !body.email.includes('@')) {
            errors.push('email must be a string containing @');
        }
    } else if (!partial) {
        errors.push('email is required');
    }

    if (Object.hasOwn(body, 'phone') && typeof body.phone !== 'string') {
        errors.push('phone must be a string');
    }

    if (Object.hasOwn(body, 'group') && !groups.includes(body.group)) {
        errors.push('group must be one of: family, friends, work');
    }

    return errors;
}

function getContactFields(body) {
    const contact = {};
    for (const field of fields) {
        if (Object.hasOwn(body, field)) {
            contact[field] = body[field];
        }
    }
    return contact;
}

async function readAll() {
    try {
        const content = await fs.readFile(filePath, 'utf8');
        const contacts = JSON.parse(content);
        if (!Array.isArray(contacts)) {
            throw new Error('Contacts data must be an array');
        }
        return contacts;
    } catch (error) {
        if (error.code === 'ENOENT') {
            await fs.mkdir(path.dirname(filePath), { recursive: true });
            // Create a missing data file, but do not overwrite one created by another request.
            try {
                await fs.writeFile(filePath, '[]', { encoding: 'utf8', flag: 'wx' });
                return [];
            } catch (createError) {
                if (createError.code !== 'EEXIST') {
                    throw createError;
                }
                return readAll();
            }
        }
        throw error;
    }
}

async function writeAll(contacts) {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const temporaryFile = filePath + '.tmp';
    await fs.writeFile(temporaryFile, JSON.stringify(contacts, null, 2) + '\n', 'utf8');
    await fs.rename(temporaryFile, filePath);
}

// Only one read-change-write operation runs at a time.
let writeQueue = Promise.resolve();

async function changeContacts(operation) {
    const previous = writeQueue;
    let release;
    writeQueue = new Promise(resolve => {
        release = resolve;
    });

    await previous;
    try {
        const contacts = await readAll();
        const result = operation(contacts);
        if (result !== null) {
            await writeAll(contacts);
        }
        return result;
    } finally {
        release();
    }
}

async function listContacts(group) {
    const contacts = await readAll();

    if (typeof group === 'string') {
        return contacts.filter(contact =>
            typeof contact.group === 'string' &&
            contact.group.toLowerCase() === group.toLowerCase()
        );
    }

    return contacts;
}

async function findContact(id) {
    const contacts = await readAll();
    return contacts.find(contact => contact.id === id) || null;
}

async function createContact(body) {
    return changeContacts(contacts => {
        const now = new Date().toISOString();
        const contact = {
            id: randomUUID(),
            ...getContactFields(body),
            createdAt: now,
            updatedAt: now
        };
        contacts.push(contact);
        return contact;
    });
}

async function replaceContact(id, body) {
    return changeContacts(contacts => {
        const index = contacts.findIndex(contact => contact.id === id);
        if (index === -1) {
            return null;
        }

        const contact = {
            id: contacts[index].id,
            ...getContactFields(body),
            createdAt: contacts[index].createdAt,
            updatedAt: new Date().toISOString()
        };

        contacts[index] = contact;
        return contact;
    });
}

async function updateContact(id, body) {
    return changeContacts(contacts => {
        const index = contacts.findIndex(contact => contact.id === id);
        if (index === -1) {
            return null;
        }

        const contact = {
            ...contacts[index],
            ...getContactFields(body),
            updatedAt: new Date().toISOString()
        };

        contacts[index] = contact;
        return contact;
    });
}

async function deleteContact(id) {
    return changeContacts(contacts => {
        const index = contacts.findIndex(contact => contact.id === id);
        if (index === -1) {
            return null;
        }

        contacts.splice(index, 1);
        return true;
    });
}

module.exports = {
    validateContact,
    listContacts,
    findContact,
    createContact,
    replaceContact,
    updateContact,
    deleteContact
};
