function getInfo(req, res) {
    return res.status(200).json({
        name: 'Khamza Yerkezhan',
        group: 'SE-2534',
        studentId: '252478',
        variant: 8,
        resource: 'Contacts',
        endpoints: [
            'GET /',
            'GET /api/contacts',
            'GET /api/contacts?group=family',
            'GET /api/contacts/:id',
            'POST /api/contacts',
            'PUT /api/contacts/:id',
            'PATCH /api/contacts/:id',
            'DELETE /api/contacts/:id'
        ]
    });
}

module.exports = { getInfo };
