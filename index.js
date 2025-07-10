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
    
    // Route for random 3 packages
    app.get("/api/packages", async (req, res) => {
      try {
        const result = await packagesCollection.aggregate([{ $sample: { size: 3 } }]).toArray();
        res.send(result);
      } catch (err) {
        res.status(500).send({ message: "Failed to fetch packages", error: err.message });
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