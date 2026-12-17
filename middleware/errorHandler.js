const multer = require("multer");

function errorHandler(error, request, response, next) {
  if (error instanceof multer.MulterError) {
    return response.status(400).json({ message: error.message });
  }

  if (error.message === "Only JPG, JPEG and PNG images are allowed.") {
    return response.status(400).json({ message: error.message });
  }

  console.error(error);
  return response.status(500).json({ message: "Internal server error." });
}

module.exports = errorHandler;
