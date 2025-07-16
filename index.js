const express = require('express');
const cors = require('cors');
const app = express();
const jwt = require('jsonwebtoken');
const verifyToken = require("./middleware/verifyToken");
const port = process.env.PORT || 5000;

const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
require('dotenv').config();
const Stripe = require('stripe');
const stripe = Stripe(process.env.STRIPE_SECRET_KEY); 


// load environment variables from .env file





//Middleware
app.use(cors());
app.use(express.json());

const verifyToken = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).send({ message: "Unauthorized Access" });
  }

  const token = authHeader.split(" ")[1];

  jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, decoded) => {
    if (err) {
      return res.status(403).send({ message: "Forbidden Access" });
    }
    req.user = decoded;
    next();
  });
};

module.exports = verifyToken;


const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.oeq8sgh.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    // await client.connect();
    
    const db = client.db(process.env.DB_NAME);
    const packagesCollection = db.collection("packages");
    const guidesCollection = db.collection("tourGuides");
    const bookingsCollection = db.collection("bookings");
    const storiesCollection = db.collection("stories");
    const usersCollection = db.collection("users");
    const applicationsCollection = db.collection("guideApplications");

  app.post("/api/jwt", (req, res) => {
  const user = req.body;

  const token = jwt.sign(user, process.env.ACCESS_TOKEN_SECRET, {
    expiresIn: "7d",
  });

  res.send({ token });
});
  
  app.get("/api/users/role/:email", async (req, res) => {
  try {
    const email = req.params.email;
    const user = await usersCollection.findOne({ email });

    if (user?.role) {
      res.send({ role: user.role });
    } else {
      res.status(404).send({ message: "User not found or role not set" });
    }
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch role", error: err.message });
  }
});

  // Get all users with optional search (by name/email) and filter (by role)
app.get("/api/users", async (req, res) => {
  try {
    const { search, role } = req.query;

    const filter = {};

    // Search by name or email (case-insensitive)
    if (search) {
      filter.$or = [
        { displayName: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    // Filter by role (tourist, tourGuide, admin)
    if (role && role !== "all") {
      filter.role = role;
    }

    const users = await usersCollection.find(filter).toArray();
    res.send(users);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch users", error: err.message });
  }
});


// Get full user data by email
app.get("/api/users/:email", async (req, res) => {
  try {
    const email = req.params.email;
    const user = await usersCollection.findOne({ email });

    if (!user) {
      return res.status(404).send({ message: "User not found" });
    }

    res.send(user);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch user", error: err.message });
  }
});

  app.post("/users", async (req, res) => {
  const { email, displayName, photoURL, role } = req.body;
  const existingUser = await db.collection("users").findOne({ email });

  if (existingUser) {
    return res.status(409).json({ message: "User already exists" });
  }

  const result = await db.collection("users").insertOne({ email, displayName, photoURL, role });
  res.status(201).json({ success: true, insertedId: result.insertedId });
});

// Save user if not exists
app.post("/api/users", async (req, res) => {
  const user = req.body;
  const existing = await usersCollection.findOne({ email: user.email });

  if (existing) {
    return res.send({ message: "User already exists" });
  }

  user.role = "tourist"; // Default role
  const result = await usersCollection.insertOne(user);
  res.send(result);
});

  // PATCH user info by email
app.patch("/api/users/:email", async (req, res) => {
  try {
    const email = req.params.email;
    const updates = req.body;

    const result = await usersCollection.updateOne(
      { email: email },
      { $set: updates }
    );

    if (result.modifiedCount > 0) {
      res.send({ success: true, message: "Profile updated" });
    } else {
      res.send({ success: false, message: "No changes made" });
    }
  } catch (err) {
    res.status(500).send({ message: "Failed to update", error: err.message });
  }
});


    // Get 4 random stories
app.get("/api/stories", async (req, res) => {
  try {
    const result = await storiesCollection.aggregate([{ $sample: { size: 4 } }]).toArray();
    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch stories", error: err.message });
  }
});

  
  app.get("/api/stories/all", async (req, res) => {
      try {
        const result = await storiesCollection.find().toArray();
        res.send(result);
      } catch (err) {
        res.status(500).send({ message: "Failed to fetch all stories", error: err.message });
      }
    });

  //Get stories by logged-in user (by email)
     app.get("/api/stories/user/:email", async (req, res) => {
  try {
    const email = req.params.email;
    const stories = await storiesCollection.find({ email }).toArray();
    res.send(stories);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch user stories", error: err.message });
  }
});

  // Get stories by guide email (if they are authors)
app.get("/api/stories/by-guide", async (req, res) => {
  try {
    const email = req.query.email;
    const result = await storiesCollection.find({ guideEmail: email }).toArray();
    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch guide stories", error: err.message });
  }
});

  //Get a single story by ID (for update page)
  app.get("/api/stories/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const story = await storiesCollection.findOne({ _id: new ObjectId(id) });

    if (!story) {
      return res.status(404).send({ message: "Story not found" });
    }

    res.send(story);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch story", error: err.message });
  }
});

   // POST route to add stories manually 
    app.post("/api/stories", async (req, res) => {
  try {
    const newStory = req.body;
    console.log("New Story Received:", newStory); 
    const result = await storiesCollection.insertOne(newStory);
    res.send({ success: true, message: "Story added", data: result });
  } catch (err) {
    console.error("Error inserting story:", err); //  Log the error
    res.status(500).send({ success: false, message: "Failed to add story", error: err.message });
  }
});
  
  //Update story title/text (basic info)
  app.patch("/api/stories/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const updates = req.body;

    const result = await storiesCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updates }
    );

    if (result.modifiedCount > 0) {
      res.send({ success: true, message: "Story updated" });
    } else {
      res.send({ success: false, message: "No changes made" });
    }
  } catch (err) {
    res.status(500).send({ message: "Failed to update story", error: err.message });
  }
});
  
  //Remove a specific image from a story ($pull)
  app.patch("/api/stories/:id/remove-image", async (req, res) => {
  try {
    const id = req.params.id;
    const { imageUrl } = req.body;

    const result = await storiesCollection.updateOne(
      { _id: new ObjectId(id) },
      { $pull: { images: imageUrl } }
    );

    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to remove image", error: err.message });
  }
});
  
  // Add new image to story ($push)
  app.patch("/api/stories/:id/add-image", async (req, res) => {
  try {
    const id = req.params.id;
    const { imageUrl } = req.body;

    const result = await storiesCollection.updateOne(
      { _id: new ObjectId(id) },
      { $push: { images: imageUrl } }
    );

    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to add image", error: err.message });
  }
});

  // Delete a story by ID
  app.delete("/api/stories/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const result = await storiesCollection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount > 0) {
      res.send({ success: true, message: "Story deleted" });
    } else {
      res.status(404).send({ success: false, message: "Story not found" });
    }
  } catch (err) {
    res.status(500).send({ message: "Failed to delete story", error: err.message });
  }
});

// GET All Applications for Admin Panel
app.get("/api/guide-applications", async (req, res) => {
  try {
    const applications = await applicationsCollection.find().toArray();
    res.send(applications);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch applications", error: err.message });
  }
});


  // Submit a guide application
app.post("/api/guide-applications", async (req, res) => {
  try {
    const data = req.body;
    const existing = await applicationsCollection.findOne({ email: data.email });

    if (existing) {
      return res.status(400).send({ success: false, message: "You already applied!" });
    }

    const result = await applicationsCollection.insertOne(data);
    res.send({ success: true, message: "Application submitted", data: result });
  } catch (err) {
    res.status(500).send({ success: false, message: "Failed to submit application", error: err.message });
  }
});

// Promote user to tourGuide + Delete Application

app.patch("/api/guide-applications/accept/:email", async (req, res) => {
  try {
    const email = req.params.email;

    // 1. Update user's role
    const userUpdate = await usersCollection.updateOne(
      { email },
      { $set: { role: "tourGuide" } }
    );

    // 2. Delete the application
    const deleteResult = await applicationsCollection.deleteOne({ email });

    res.send({
      success: true,
      message: "User promoted to tourGuide and application removed",
      updated: userUpdate.modifiedCount,
      deleted: deleteResult.deletedCount,
    });
  } catch (err) {
    res.status(500).send({ message: "Failed to accept application", error: err.message });
  }
});

  app.delete("/api/guide-applications/reject/:email", async (req, res) => {
  try {
    const email = req.params.email;
    const result = await applicationsCollection.deleteOne({ email });

    if (result.deletedCount > 0) {
      res.send({ success: true, message: "Application rejected and deleted" });
    } else {
      res.status(404).send({ success: false, message: "Application not found" });
    }
  } catch (err) {
    res.status(500).send({ message: "Failed to reject application", error: err.message });
  }
});

    
    // Route for random 3 packages
    app.get("/api/packages", async (req, res) => {
      try {
        const result = await packagesCollection.aggregate([{ $sample: { size: 3 } }]).toArray();
        res.send(result);
      } catch (err) {
        res.status(500).send({ message: "Failed to fetch packages", error: err.message });
      }
    });

    // ADD THIS to get all packages
app.get("/api/packages/all", async (req, res) => {
  try {
    const result = await packagesCollection.find().toArray();
    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch all packages", error: err.message });
  }
});


    // Get package by ID
app.get("/api/packages/:id", async (req, res) => {
  try {
    const id = req.params.id;
    
    const result = await packagesCollection.findOne({ _id: new ObjectId(id) });

    if (!result) {
      return res.status(404).send({ message: "Package not found" });
    }

    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch package", error: err.message });
  }
});


    // Route for random 6 tour guides
    app.get("/api/guides", async (req, res) => {
      try {
        const result = await guidesCollection.aggregate([{ $sample: { size: 6 } }]).toArray();
        res.send(result);
      } catch (err) {
        res.status(500).send({ message: "Failed to fetch guides", error: err.message });
      }
    });

    // Get single guide by ID
app.get("/api/guides/:id", async (req, res) => {
  try {
    const id = req.params.id;

    const guide = await guidesCollection.findOne({ _id: new ObjectId(id) }); 

    if (!guide) {
      return res.status(404).send({ message: "Guide not found" });
    }

    res.send(guide);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch guide", error: err.message });
  }
});

  // Add a new tour package (admin only)
app.post("/api/packages", async (req, res) => {
  try {
    const newPackage = req.body;
    const result = await packagesCollection.insertOne(newPackage);
    res.send({ success: true, message: "Package added successfully", data: result });
  } catch (err) {
    res.status(500).send({ success: false, message: "Failed to add package", error: err.message });
  }
});


// Get a guide by email
app.get("/api/guides/email/:email", async (req, res) => {
  try {
    const email = req.params.email;
    const guide = await guidesCollection.findOne({ email });

    if (!guide) {
      return res.status(404).send({ message: "Guide not found" });
    }

    res.send(guide);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch guide", error: err.message });
  }
});


  // Get all assigned tours for a specific tour guide by email
    app.get("/api/assigned-tours/:guideEmail", async (req, res) => {
      try {
        const guideEmail = req.params.guideEmail;
        const tours = await bookingsCollection.find({ guideEmail }).toArray();
        res.send(tours);
      } catch (err) {
        res.status(500).send({ message: "Failed to fetch assigned tours", error: err.message });
      }
    });

    // Update status of a booking (accept/reject)
app.patch("/api/assigned-tours/:id/status", async (req, res) => {
  try {
    const id = req.params.id;
    const { status } = req.body; // status can be 'accepted' or 'rejected'

    
    const result = await bookingsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status } }
    );

    if (result.modifiedCount > 0) {
      res.send({ success: true, message: "Status updated" });
    } else {
      res.status(404).send({ success: false, message: "Booking not found or no changes made" });
    }
  } catch (err) {
    res.status(500).send({ message: "Failed to update status", error: err.message });
  }
});

// Admin statistics endpoint
app.get("/api/admin-stats",verifyToken, async (req, res) => {
  try {
    const totalPayments = await bookingsCollection
      .aggregate([
        { $match: { status: "accepted" } },
        { $group: { _id: null, total: { $sum: "$price" } } }
      ])
      .toArray();

    const totalTourGuides = await usersCollection.countDocuments({ role: "tourGuide" });
    const totalPackages = await packagesCollection.estimatedDocumentCount();
    const totalTourists = await usersCollection.countDocuments({ role: "tourist" });
    const totalStories = await storiesCollection.estimatedDocumentCount();

    res.send({
      totalPayments: totalPayments[0]?.total || 0,
      totalTourGuides,
      totalPackages,
      totalTourists,
      totalStories
    });
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch admin stats", error: err.message });
  }
});

   app.post('/api/create-payment-intent', async (req, res) => {
  try {
    const { price } = req.body; // amount in USD (or your currency)

    // Stripe expects amount in cents (for USD)
    const amount = Math.round(price * 100);

    const paymentIntent = await stripe.paymentIntents.create({
      amount,
      currency: 'usd',
      payment_method_types: ['card'],
    });

    res.send({
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send({ error: error.message });
  }
});

    app.get("/api/bookings",verifyToken, async (req, res) => {
  try {
    const email = req.query.email;
    if (email !== req.user.email) {
    return res.status(403).send({ message: "Forbidden Access" });
  }
    const result = await bookingsCollection.find({ touristEmail: email }).toArray();
    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch bookings", error: err.message });
  }
});

  app.get("/api/bookings/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const booking = await bookingsCollection.findOne({ _id: new ObjectId(id) });
    if (!booking) {
      return res.status(404).send({ message: "Booking not found" });
    }
    res.send(booking);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch booking", error: err.message });
  }
});


    // Create a new booking
app.post("/api/bookings", async (req, res) => {
  try {
    const booking = req.body;
    booking.status = "pending"; 

    const result = await bookingsCollection.insertOne(booking);
    res.send({ success: true, message: "Booking successful", data: result });
  } catch (err) {
    res.status(500).send({ success: false, message: "Booking failed", error: err.message });
  }
});

// PATCH booking payment update - mark status "in review" and save payment details
app.patch("/api/bookings/:id/pay", async (req, res) => {
  try {
    const id = req.params.id;
    const { paymentId } = req.body; // Stripe payment ID

    const result = await bookingsCollection.updateOne(
      { _id: new ObjectId(id), status: "pending" },
      { $set: { status: "in review", paymentId } }
    );

    if (result.modifiedCount > 0) {
      res.send({ success: true, message: "Payment recorded and status updated" });
    } else {
      res.status(400).send({ success: false, message: "Booking not found or already paid" });
    }
  } catch (err) {
    res.status(500).send({ message: "Failed to update payment", error: err.message });
  }
});

  // DELETE a booking by ID
app.delete("/api/bookings/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const result = await bookingsCollection.deleteOne({ _id: new ObjectId(id) });

    if (result.deletedCount > 0) {
      res.send({ success: true, message: "Booking deleted" });
    } else {
      res.status(404).send({ success: false, message: "Booking not found" });
    }
  } catch (err) {
    res.status(500).send({ message: "Failed to delete booking", error: err.message });
  }
});


    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);



//Sample route
app.get('/', (req, res) => {
  res.send('Tourism Server is running');
});

//Start the server
app.listen(port, () => {
  console.log(`Tourism Server is running on port ${port}`);
});