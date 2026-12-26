const express = require('express');
const controller = require('../controllers/contacts.controller');
const { validateContact } = require('../models/contacts.model');
const validate = require('../middleware/validate');
const methodNotAllowed = require('../middleware/methodNotAllowed');

const router = express.Router();

router.route('/')
    .head(methodNotAllowed('GET, POST'))
    .get(controller.getContacts)
    .post(validate(validateContact), controller.createContact)
    .all(methodNotAllowed('GET, POST'));

router.route('/:id')
    .head(methodNotAllowed('GET, PUT, PATCH, DELETE'))
    .get(controller.getContact)
    .put(validate(validateContact), controller.replaceContact)
    .patch(validate(validateContact, true), controller.updateContact)
    .delete(controller.deleteContact)
    .all(methodNotAllowed('GET, PUT, PATCH, DELETE'));

module.exports = router;
