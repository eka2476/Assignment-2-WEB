const express = require('express');
const requestId = require('./middleware/requestId');
const logger = require('./middleware/logger');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const infoRouter = require('./routes/info.routes');
const contactsRouter = require('./routes/contacts.routes');

const app = express();

app.disable('x-powered-by');

app.use(requestId);
app.use(logger);
app.use(express.json({ strict: false }));

app.use('/', infoRouter);
app.use('/api/contacts', contactsRouter);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
