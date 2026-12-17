const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const database = require("../config/database");

const MAX_FAILED_ATTEMPTS = 4;

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function getImagePath(file) {
  return file ? `/uploads/${file.filename}` : null;
}

function getClientIp(request) {
  const forwardedFor = request.headers["x-forwarded-for"];
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  return request.ip || "unknown";
}

function insertAttempt(userId, request, status, imagePath) {
  database.prepare(`
    INSERT INTO login_attempts
      (user_id, ip_address, status, user_image, user_agent)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    userId,
    getClientIp(request),
    status,
    imagePath,
    request.headers["user-agent"] || "unknown"
  );
}

async function register(request, response, next) {
  try {
    const fullName = request.body.full_name ? request.body.full_name.trim() : "";
    const email = request.body.email ? normalizeEmail(request.body.email) : "";
    const password = request.body.password || "";

    if (!fullName || !email || !password) {
      return response.status(400).json({
        message: "Full name, email and password are required."
      });
    }

    if (!isValidEmail(email)) {
      return response.status(400).json({ message: "Enter a valid email address." });
    }

    if (password.length < 6) {
      return response.status(400).json({
        message: "Password must be at least 6 characters."
      });
    }

    const existingUser = database
      .prepare("SELECT user_id FROM users WHERE email = ?")
      .get(email);

    if (existingUser) {
      return response.status(409).json({ message: "Email is already registered." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const imagePath = getImagePath(request.file);
    const result = database.prepare(`
      INSERT INTO users (full_name, email, password, profile_image)
      VALUES (?, ?, ?, ?)
    `).run(fullName, email, hashedPassword, imagePath);

    return response.status(201).json({
      message: "Registration successful.",
      user_id: result.lastInsertRowid
    });
  } catch (error) {
    return next(error);
  }
}

async function login(request, response, next) {
  try {
    const email = request.body.email ? normalizeEmail(request.body.email) : "";
    const password = request.body.password || "";
    const imagePath = getImagePath(request.file);

    if (!email || !password) {
      return response.status(400).json({
        message: "Email and password are required."
      });
    }

    if (!isValidEmail(email)) {
      return response.status(400).json({ message: "Enter a valid email address." });
    }

    if (password.length < 6) {
      return response.status(400).json({
        message: "Password must be at least 6 characters."
      });
    }

    const user = database
      .prepare("SELECT * FROM users WHERE email = ?")
      .get(email);

    if (!user) {
      insertAttempt(null, request, "FAILED", imagePath);
      return response.status(401).json({
        message: "Invalid email or password.",
        attemptsRemaining: null
      });
    }

    if (user.is_locked) {
      insertAttempt(user.user_id, request, "LOCKED", imagePath);
      return response.status(423).json({
        message: "Your account is locked. Please contact an administrator.",
        isLocked: true
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      const failedAttempts = user.failed_attempts + 1;
      const lockAccount = failedAttempts > MAX_FAILED_ATTEMPTS;

      database.transaction(() => {
        database.prepare(`
          UPDATE users
          SET failed_attempts = ?, is_locked = ?, updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ?
        `).run(failedAttempts, lockAccount ? 1 : 0, user.user_id);

        insertAttempt(
          user.user_id,
          request,
          lockAccount ? "LOCKED" : "FAILED",
          imagePath
        );
      })();

      if (lockAccount) {
        return response.status(423).json({
          message: "Your account is locked after too many failed attempts.",
          isLocked: true
        });
      }

      return response.status(401).json({
        message: "Invalid email or password.",
        attemptsRemaining: MAX_FAILED_ATTEMPTS + 1 - failedAttempts
      });
    }

    database.transaction(() => {
      database.prepare(`
        UPDATE users
        SET failed_attempts = 0,
            is_locked = FALSE,
            profile_image = COALESCE(?, profile_image),
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
      `).run(imagePath, user.user_id);

      insertAttempt(user.user_id, request, "SUCCESS", imagePath);
    })();

    const token = jwt.sign(
      { user_id: user.user_id },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    return response.json({
      message: "Login successful.",
      token,
      user: {
        user_id: user.user_id,
        full_name: user.full_name,
        email: user.email,
        profile_image: imagePath || user.profile_image
      }
    });
  } catch (error) {
    return next(error);
  }
}

function getAttempts(request, response, next) {
  try {
    const userId = Number(request.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return response.status(400).json({ message: "A valid user ID is required." });
    }

    if (request.user.user_id !== userId) {
      return response.status(403).json({ message: "Access denied." });
    }

    const attempts = database.prepare(`
      SELECT attempt_id, user_id, ip_address, status, attempted_at,
             user_image, user_agent
      FROM login_attempts
      WHERE user_id = ?
      ORDER BY attempted_at DESC, attempt_id DESC
    `).all(userId);

    return response.json({ attempts });
  } catch (error) {
    return next(error);
  }
}

function getUser(request, response, next) {
  try {
    const userId = Number(request.params.userId);
    if (!Number.isInteger(userId) || userId <= 0) {
      return response.status(400).json({ message: "A valid user ID is required." });
    }

    if (request.user.user_id !== userId) {
      return response.status(403).json({ message: "Access denied." });
    }

    const user = database.prepare(`
      SELECT user_id, full_name, email, profile_image
      FROM users
      WHERE user_id = ?
    `).get(userId);

    if (!user) {
      return response.status(404).json({ message: "User not found." });
    }

    if (request.user.user_id !== user.user_id) {
      return response.status(403).json({ message: "Access denied." });
    }

    return response.json({ user });
  } catch (error) {
    return next(error);
  }
}

function getLockStatus(request, response, next) {
  try {
    const email = request.params.email
      ? normalizeEmail(decodeURIComponent(request.params.email))
      : "";

    if (!isValidEmail(email)) {
      return response.status(400).json({ message: "A valid email is required." });
    }

    const user = database.prepare(`
      SELECT user_id, is_locked, failed_attempts
      FROM users
      WHERE email = ?
    `).get(email);

    if (!user) {
      return response.status(404).json({ message: "User not found." });
    }

    return response.json({
      user_id: user.user_id,
      isLocked: Boolean(user.is_locked),
      failedAttempts: user.failed_attempts
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  register,
  login,
  getUser,
  getAttempts,
  getLockStatus
};
