import mongoose from "mongoose";
import User from "./src/models/User.js";

mongoose.connect("mongodb://127.0.0.1:27017/swasth-setu").then(async () => {
  const users = await User.find({});
  users.forEach(u => console.log(u.email, u.googleFit));
  process.exit(0);
});
