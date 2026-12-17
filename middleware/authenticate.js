const jwt = require("jsonwebtoken");

function authenticate(request, response, next) {
  const authorizationHeader = request.headers.authorization;

  if (!authorizationHeader || !authorizationHeader.startsWith("Bearer ")) {
    return response.status(401).json({ message: "Authentication required." });
  }

  const token = authorizationHeader.slice(7);

  try {
    const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
    request.user = { user_id: decodedToken.user_id };
    return next();
  } catch (error) {
    return response.status(401).json({ message: "Invalid or expired session." });
  }
}

module.exports = authenticate;
