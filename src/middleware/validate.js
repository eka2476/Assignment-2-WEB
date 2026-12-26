function validate(validationRules, partial = false) {
    return (req, res, next) => {
        const errors = validationRules(req.body, partial);

        if (errors.length > 0) {
            return res.status(400).json({
                error: {
                    status: 400,
                    message: 'Validation failed',
                    details: errors
                }
            });
        }

        next();
    };
}

module.exports = validate;
