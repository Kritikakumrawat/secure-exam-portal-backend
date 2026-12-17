require("dotenv").config();

const express = require("express");
const path = require("path");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const errorHandler = require("./middleware/errorHandler");

const app = express();
const port = process.env.PORT || 5000;

app.use(express.json());
app.use(cors());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/api/auth", authRoutes);

app.get("/", (request, response) => {
  response.json({ message: "Exam Portal Authentication API is running." });
});

app.use(errorHandler);

app.listen(port, () => {
  console.log(`Backend server running at http://localhost:${port}`);
});
