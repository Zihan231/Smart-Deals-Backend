const express = require("express");
const app = express();
const cors = require("cors");
const port = process.env.PORT || 5000;
require("dotenv").config();

// middle Ware
app.use(cors());

// for Json Body parse
app.use(express.json());

// Firebase
const admin = require("firebase-admin");

const serviceAccount = require("./firebase.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
// DB connects
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const uri = `mongodb+srv://${process.env.DB_User}:${process.env.DB_Pass}@curd-service.6ebidhj.mongodb.net/?appName=Curd-Service`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();
    const database = client.db("smart-deals");
    const productsCollection = database.collection("products");
    const bidsCollection = database.collection("bids");
    const usersCollection = database.collection("users");

    //Set User
    app.post("/create/user", async (req, res) => {
      const data = req.body;
      const email = data.email;
      const query = { email: email };
      const exitUser = await usersCollection.findOne(query);
      if (exitUser) {
        res.send({ message: "Already exist" });
      } else {
        const result = await usersCollection.insertOne(data);
        res.send(result);
      }
    });
    //   get products
    app.get("/recent-Products", async (req, res) => {
      const sortField = { created_at: -1 };
      const cursor = productsCollection.find({}).sort(sortField).limit(6);
      const result = await cursor.toArray();
      res.send(result);
    });
    app.get("/all-products", async (req, res) => {
      const sortField = { price: 1 };
      const cursor = productsCollection.find({}).sort(sortField);
      const result = await cursor.toArray();
      res.send(result);
    });
    //   get Product By id
    app.get("/product/:id", async (req, res) => {
      const ID = req.params.id;
      const filter = { _id: new ObjectId(ID) };
      const result = await productsCollection.findOne(filter);
      res.send(result);
    });
    //   Add Products
    app.post("/addProducts", async (req, res) => {
      const data = req.body;
      const result = await productsCollection.insertOne(data);
      res.send(result);
      //console.log(result);
    });
    //   Update Details
    app.patch("/update/:id", async (req, res) => {
      const ID = req.params.id;
      const reqData = req.body;
      const filter = { _id: new ObjectId(ID) };
      const Update = {
        $set: {
          name: reqData.name,
          price: reqData.price,
        },
      };
      const result = await productsCollection.updateOne(filter, Update);
      res.send(result);
    });
    //   Delete Products
    app.delete("/delete/:id", async (req, res) => {
      const Id = req.params.id;
      const query = { _id: new ObjectId(Id) };
      const result = await productsCollection.deleteOne(query);
      res.send(result);
      //   console.log("Hitting delete")
    });

    // Bids Logics

    // See all bids
    app.get("/allBids", async (req, res) => {
      const cursor = bidsCollection.find();
      const result = await cursor.toArray();
      res.send(result);
    });
    // See bids by product ID
    app.get("/allBids/:id", async (req, res) => {
      const Id = req.params.id;
      // console.log(Id);
      const query = { product_id: Id };
      const cursor = bidsCollection.find(query);
      const result = await cursor.toArray();
      result.sort((b, a) => Number(a.bid_price) - Number(b.bid_price));
      res.send(result);
    });

    //   Add Bids
    app.post("/addBid", async (req, res) => {
      const data = req.body;
      const result = await bidsCollection.insertOne(data);
      res.send(result);
    });

    //   Delete Bids
    app.delete("/bids/delete/:id", async (req, res) => {
      console.log("Hitting delete");
      const Id = req.params.id;
      const query = { _id: new ObjectId(Id) };
      const result = await bidsCollection.deleteOne(query);
      res.send(result);
    });
    //Bids by email
    const verifyFirebaseToken = async (req, res, next) => {
      if (!req.headers.authorization) {
        return res.status(401).send({ message: "Unauthorized Access !!" });
      }
      const token = req.headers.authorization.split(" ")[1];
      if (!token) {
        return res.status(401).send({ message: "Unauthorized Access !!" });
      }
      try {
        const userInfo = await admin.auth().verifyIdToken(token);
        req.authenticEmail = userInfo?.email;
        console.log(userInfo.email);
        next();
      } catch (error) {
        return res.status(401).send({ message: "Unauthorized Access !!" });
      }
    };
    app.get("/myBids/:email", verifyFirebaseToken, async (req, res) => {
      // console.log(token);
      const Email = req.params.email;
      if (Email !== req.authenticEmail) {
        return res.status(403).send({ message: "Forbidden Access !!" });
      }
      const query = { buyer_email: Email };
      const data = bidsCollection.find(query);
      const result = await data.toArray();
      return res.json(result);
    });

    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("hello");
});

app.listen(port, () => {
  console.log("Running on Port:", port);
});
