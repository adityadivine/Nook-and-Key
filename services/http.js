class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireOrigin(origin) {
  return (req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('origin') !== origin) {
      throw new HttpError(403, 'Open this form from WanderLust and try again.');
    }
    next();
  };
}

module.exports = { HttpError, requireOrigin };
