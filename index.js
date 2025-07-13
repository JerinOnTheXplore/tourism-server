const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 5000;
const { MongoClient, ServerApiVersion } = require('mongodb');
require('dotenv').config();

// load environment variables from .env file





//Middleware
app.use(cors());
app.use(express.json());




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


    
    // Route for random 3 packages
    app.get("/api/packages", async (req, res) => {
      try {
        const result = await packagesCollection.aggregate([{ $sample: { size: 3 } }]).toArray();
        res.send(result);
      } catch (err) {
        res.status(500).send({ message: "Failed to fetch packages", error: err.message });
      }
    });

    // Get package by ID
app.get("/api/packages/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const { ObjectId } = require('mongodb');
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
    const { ObjectId } = require("mongodb");
    const result = await guidesCollection.findOne({ _id: new ObjectId(id) });

    if (!result) {
      return res.status(404).send({ message: "Guide not found" });
    }

    res.send(result);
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

    const { ObjectId } = require("mongodb");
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


    app.get("/api/bookings", async (req, res) => {
  try {
    const email = req.query.email;
    const result = await bookingsCollection.find({ touristEmail: email }).toArray();
    res.send(result);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch bookings", error: err.message });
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