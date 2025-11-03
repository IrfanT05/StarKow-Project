require("dotenv").config();
const express = require("express");
const path = require("path");
const mongoose = require("mongoose");
const session = require('express-session'); // moved up
const app = express();
const bcrypt = require('bcrypt');
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => console.log("✅ Connected to MongoDB"))
.catch(err => console.error("❌ MongoDB connection error:", err));

// Define User schema
const signupSchema = new mongoose.Schema({
  name: String,
  email: String,
  username: String,
  password: String,
  downloadedCards: { type: Number, default: 0 },
  savedCards: [
    {
      image: String,
      customText: String,
      savedAt: Date
    }
  ],
  cardDrafts: [
    {
      image: String,
      toEmail: String,
      text: String, // e.g. [[TO]]Jess[[/TO]] [[MSG]]Hi Jess![[/MSG]] [[FROM]]Toby[[/FROM]]
      createdAt: { type: Date, default: Date.now }
    }
  ]
  
});


const User = mongoose.model('User', signupSchema, 'signupdeets');

// Setup session (must be BEFORE routes)
app.use(session({
    secret: 'your_secret_key_here', // replace this with a strong random string
    resave: false,
    saveUninitialized: false,
}));

// Middlewares
app.use(express.static("public"));

// Routes
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "barnpage.html"));
});

app.post("/signup", async (req, res) => {
  const { name, email, username, password } = req.body;
  console.log("🚀 Received signup data:", { name, email, username, password });

  try {
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ message: "Username already taken." });
    }

    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);
    const newUser = new User({ name, email, username, password: hashedPassword });
    await newUser.save();

    console.log("✅ User saved to MongoDB.");
    res.status(201).json({ redirect: "/signin.html" });
  } catch (err) {
    console.error("❌ Error saving user:", err);
    res.status(500).json({ message: "Server error" });
    res.status(400).json({ message: "Username already taken." });
  }
});

app.post("/signin", async (req, res) => {
  const { username, password } = req.body;
  console.log("🟨 Sign-in attempt:", { username, password });

  try {
    const user = await User.findOne({ username });

    if (!user) {
      console.log("❌ Username not found");
      return res.status(401).json({ message: "Invalid username or password" });
    }

    console.log("🧠 Comparing passwords:");
    console.log("↪️ Input password:", password);
    console.log("↪️ Stored password:", user.password);

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      console.log("❌ Password does not match");
      return res.status(401).json({ message: "Invalid username or password" });
    }
    

    // ✅ Save user info in session after successful login
    req.session.user = {
      id: user._id,
      name: user.name,
      username: user.username
    };

    console.log("✅ Login successful. Session user set:", req.session.user);
    res.status(200).json({ message: `Welcome, ${user.name}!` });

  } catch (err) {
    console.error("❌ Server error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// Protected profile page
app.get("/profile", (req, res) => {
  if (!req.session.user) {
    return res.redirect('/signin.html');  // or '/login'
  }

  const { name, username } = req.session.user;
  res.send(`<h1>Welcome, ${name}!</h1><p>Username: ${username}</p>`);
});

// Logout
app.get("/logout", (req, res) => {
  req.session.destroy(err => {
    if (err) {
      console.error("❌ Error destroying session:", err);
      return res.status(500).send("Server error");
    }
    res.redirect('/');
  });
});
// Serve userprofile.html if logged in
app.get("/userprofile", (req, res) => {
  if (!req.session.user) {
    return res.redirect('/signin.html');
  }
  res.sendFile(path.join(__dirname, "public", "userprofile.html"));
});

// Provide user data to the frontend
app.get("/userinfo", async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: "Not logged in" });
  }

  try {
    const user = await User.findById(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({
      name: user.name,
      username: user.username,
      downloadedCards: user.downloadedCards || 0,
      savedCards: user.savedCards || [],
      savedDrafts: user.cardDrafts || []  // 👈 add this
    });
  } catch (err) {
    console.error('❌ Error getting user info:', err);
    res.status(500).json({ message: "Server error" });
  }
});

app.get("/basket", (req, res) => {
  if (req.session.user) {
    // User is logged in ➔ serve the logged-in basket page
    res.sendFile(path.join(__dirname, "public", "userBasket.html"));
  } else {
    // User is NOT logged in ➔ serve the logged-out basket page
    res.sendFile(path.join(__dirname, "public", "logoutBasket.html"));
  }
});
app.post('/save-to-basket', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: "User not logged in" });
  }

  const { image, customText } = req.body;

  if (!image || !customText) {
    return res.status(400).json({ message: "Missing card data" });
  }

  try {
    // You should have a User model already
    const user = await User.findById(req.session.user.id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Add the new card to user's savedCards array
    user.savedCards = user.savedCards || []; // if savedCards doesn't exist yet
    user.savedCards.push({
      image: image,
      customText: customText,
      savedAt: new Date()
    });

    await user.save();

    res.status(200).json({ message: "Card saved successfully!" });

  } catch (err) {
    console.error("❌ Error saving card:", err);
    res.status(500).json({ message: "Server error" });
  }
});
app.get('/get-basket', async (req, res) => {
  console.log("Session user:", req.session.user);
  if (!req.session.user) {
    return res.status(401).json({ message: "Not logged in" });
  }

  try {
    const user = await User.findById(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(user.savedCards || []);
  } catch (err) {
    console.error("❌ Error fetching basket:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.post('/delete-basket-item', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: "Not logged in" });
  }

  const { index } = req.body;

  try {
    const user = await User.findById(req.session.user.id);

    if (!user || !user.savedCards || index < 0 || index >= user.savedCards.length) {
      return res.status(400).json({ message: "Invalid card index" });
    }

    user.savedCards.splice(index, 1); // Remove the card
    await user.save();
    res.json({ message: "Card deleted successfully" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});
app.post('/card-downloaded', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: "Not logged in" });
  }

  try {
    const user = await User.findById(req.session.user.id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    user.downloadedCards = (user.downloadedCards || 0) + 1;
    await user.save();

    res.json({ message: "Downloaded card count updated" });
  } catch (err) {
    console.error('❌ Error updating downloaded count:', err);
    res.status(500).json({ message: "Server error" });
  }
});

// Start server
const PORT = process.env.PORT || 2800;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
// Add this route to your existing Express server
const nodemailer = require('nodemailer');
const { error } = require("console");

app.post('/email-card', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: "Not logged in" });
  }

  const { toEmail, imageData } = req.body;

  if (!toEmail || !imageData) {
    return res.status(400).json({ message: "Missing email or image data" });
  }

  try {
    const transporter = nodemailer.createTransport({
      host: "sandbox.smtp.mailtrap.io",
      port: 2525,
      auth: {
        user: process.env.EMAIL_USER, // set in your .env
        pass: process.env.EMAIL_PASS
      }
    });

    const mailOptions = {
      from: '"Star Kow" <noreply@starkow.com>',
      to: toEmail,
      subject: 'Your Star Kow Card 🎉',
      html: `
        <p>Here is your card, sent with love from Star Kow 💌</p>
        <img src="cid:cardImage" style="width:100%;max-width:500px;border-radius:12px;" alt="Card Image" />
      `,
      attachments: [
        {
          filename: 'card.png',
          content: imageData.split("base64,")[1],
          encoding: 'base64',
          cid: 'cardImage' // 👈 reference this in the HTML
        }
      ]
    };
    

    const info = await transporter.sendMail(mailOptions);
    console.log("✅ Mailtrap email sent:", info.messageId);

    res.status(200).json({ message: "Email sent via Mailtrap!" });

  } catch (err) {
    console.error('❌ Email sending error:', err);
    res.status(500).json({ message: "Failed to send email.", error: err.message });
  }
});


app.post('/save-draft', async (req, res) => {
  if (!req.session.user) return res.status(401).json({ message: "Not logged in" });

  const { imageData, toEmail, text } = req.body;

  if (!imageData || !toEmail || !text) {
    return res.status(400).json({ message: "Missing draft content" });
  }

  try {
    const user = await User.findById(req.session.user.id);
    user.cardDrafts.push({ image: imageData, toEmail, text });
    await user.save();

    res.status(200).json({ message: "Draft saved!" });
  } catch (err) {
    console.error("Error saving draft:", err);
    res.status(500).json({ message: "Server error" });
  }
});


app.get('/get-drafts', async (req, res) => {
  if (!req.session.user) return res.status(401).json({ message: "Not logged in" });

  try {
    const user = await User.findById(req.session.user.id);
    res.json(user.cardDrafts || []);
  } catch (err) {
    console.error("❌ Error fetching drafts:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.post('/delete-draft', async (req, res) => {
  const { index } = req.body;
  if (!req.session.user) return res.status(401).json({ message: "Not logged in" });

  try {
    const user = await User.findById(req.session.user.id);

    if (!user || index < 0 || index >= user.cardDrafts.length) {
      return res.status(400).json({ message: "Invalid index" });
    }

    user.cardDrafts.splice(index, 1);
    await user.save();

    res.json({ message: "Draft deleted" });
  } catch (err) {
    console.error("❌ Delete error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.post('/delete-account', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: "Not logged in" });
  }

  try {
    // Delete the user from the database
    await User.findByIdAndDelete(req.session.user.id);

    // Destroy the session
    req.session.destroy(err => {
      if (err) {
        console.error("❌ Session destroy error:", err);
        return res.status(500).json({ message: "Failed to delete session" });
      }
      res.clearCookie('connect.sid'); // optional: clean up session cookie
      res.status(200).json({ message: "Account deleted successfully" });
    });

  } catch (err) {
    console.error("❌ Error deleting account:", err);
    res.status(500).json({ message: "Server error" });
  }
});

app.post('/update-user', async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({ message: "Not logged in" });
  }

  const { name, email, username } = req.body;

  try {
    // Check if new username already exists (and it's not the current user)
    const usernameExists = await User.findOne({
      username,
      _id: { $ne: req.session.user.id }
    });

    if (usernameExists) {
      return res.status(400).json({ message: "Username already taken." });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.session.user.id,
      { name, email, username },
      { new: true }
    );

    if (!updatedUser) return res.status(404).json({ message: "User not found" });

    // Update session data with new info
    req.session.user.name = updatedUser.name;
    req.session.user.username = updatedUser.username;

    res.json({ message: "✅ Details updated successfully!" });

  } catch (err) {
    console.error("❌ Error updating user:", err);
    res.status(500).json({ message: "Server error" });
  }
});

