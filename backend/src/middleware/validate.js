const ApiError = require('../utils/apiError');

// validate({ body: zodSchema, params: zodSchema, query: zodSchema })
module.exports = function validate(schemas) {
  return function (req, res, next) {
    try {
      if (schemas.body) req.body = schemas.body.parse(req.body);
      if (schemas.params) req.params = schemas.params.parse(req.params);
      if (schemas.query) req.query = schemas.query.parse(req.query);
      next();
    } catch (err) {
      next(new ApiError(400, err.errors ? JSON.stringify(err.errors) : 'Invalid request', 'VALIDATION_ERROR'));
    }
  };
};
