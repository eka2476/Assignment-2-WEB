const model = require('../models/contacts.model');

function contactNotFound(res) {
    return res.status(404).json({
        error: { status: 404, message: 'Contact not found' }
    });
}

async function getContacts(req, res) {
    const group = Array.isArray(req.query.group) ? req.query.group[0] : req.query.group;
    const contacts = await model.listContacts(group);
    return res.status(200).json({
        count: contacts.length,
        data: contacts
    });
}

async function getContact(req, res) {
    const contact = await model.findContact(req.params.id);
    if (!contact) {
        return contactNotFound(res);
    }
    return res.status(200).json({ data: contact });
}

async function createContact(req, res) {
    const contact = await model.createContact(req.body);
    res.set('Location', '/api/contacts/' + contact.id);
    return res.status(201).json({ data: contact });
}

async function replaceContact(req, res) {
    const contact = await model.replaceContact(req.params.id, req.body);
    if (!contact) {
        return contactNotFound(res);
    }
    return res.status(200).json({ data: contact });
}

async function updateContact(req, res) {
    const contact = await model.updateContact(req.params.id, req.body);
    if (!contact) {
        return contactNotFound(res);
    }
    return res.status(200).json({ data: contact });
}

async function deleteContact(req, res) {
    const deleted = await model.deleteContact(req.params.id);
    if (!deleted) {
        return contactNotFound(res);
    }
    return res.status(204).end();
}

module.exports = {
    getContacts,
    getContact,
    createContact,
    replaceContact,
    updateContact,
    deleteContact
};
