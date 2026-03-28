import { google } from "googleapis";
import User from "../models/User.js";
import Activity from "../models/Activity.js";
import DailyHealthLog from "../models/DailyHealthLog.js";
import axios from "axios";

const getOauth2Client = () => {
  return new google.auth.OAuth2(
    process.env.GOOGLE_FIT_CLIENT_ID,
    process.env.GOOGLE_FIT_CLIENT_SECRET,
    process.env.GOOGLE_FIT_REDIRECT_URI || "http://localhost:4000/api/googlefit/callback"
  );
};

export const connectGoogleFit = (req, res) => {
  const oauth2Client = getOauth2Client();
  const scopes = [
    "https://www.googleapis.com/auth/fitness.activity.read",
    "https://www.googleapis.com/auth/fitness.heart_rate.read",
    "https://www.googleapis.com/auth/fitness.sleep.read",
    "https://www.googleapis.com/auth/fitness.location.read",
    "https://www.googleapis.com/auth/fitness.body.read"
  ];
  
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    scope: scopes,
    state: req.user.id,
    prompt: "consent"
  });
  
  res.redirect(url);
};

export const googleFitCallback = async (req, res) => {
  try {
    const { code, state } = req.query; // state is userId
    const oauth2Client = getOauth2Client();
    
    const { tokens } = await oauth2Client.getToken(code);
    
    await User.findByIdAndUpdate(state, {
      "googleFit.accessToken": tokens.access_token,
      "googleFit.refreshToken": tokens.refresh_token,
      "googleFit.expiresAt": tokens.expiry_date
    });
    
    res.json({ message: "Google Fit connected successfully! You can close this window." });
  } catch (error) {
    console.error("Google Fit OAuth Error:", error);
    res.status(500).json({ message: "Google Fit OAuth failed" });
  }
};

const ensureValidGoogleFitToken = async (user) => {
  const oauth2Client = getOauth2Client();
  oauth2Client.setCredentials({
    access_token: user.googleFit.accessToken,
    refresh_token: user.googleFit.refreshToken,
    expiry_date: user.googleFit.expiresAt
  });
  
  // If token is expired, this will refresh it.
  await oauth2Client.getAccessToken();
  const credentials = oauth2Client.credentials;
  
  if (credentials.access_token !== user.googleFit.accessToken) {
    user.googleFit.accessToken = credentials.access_token;
    if (credentials.refresh_token) user.googleFit.refreshToken = credentials.refresh_token;
    if (credentials.expiry_date) user.googleFit.expiresAt = credentials.expiry_date;
    await user.save();
  }
  
  return credentials.access_token;
};

// Sync Google Fit
export const syncGoogleFit = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user || !user.googleFit || !user.googleFit.refreshToken) {
      return res.status(400).json({ message: "Google Fit not connected" });
    }
    
    const accessToken = await ensureValidGoogleFitToken(user);
    
    // Time range: Last 7 days
    const endTime = Date.now();
    const startTime = endTime - 7 * 24 * 60 * 60 * 1000;
    
    // Aggregation request
    const response = await axios.post(
      "https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate",
      {
        aggregateBy: [
          { dataTypeName: "com.google.step_count.delta" },
          { dataTypeName: "com.google.calories.expended" },
          { dataTypeName: "com.google.heart_rate.bpm" },
          { dataTypeName: "com.google.distance.delta" }
        ],
        bucketByTime: { durationMillis: 86400000 },
        startTimeMillis: startTime,
        endTimeMillis: endTime
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        }
      }
    );
    
    const buckets = response.data.bucket || [];
    let daysSynced = 0;
    
    for (const bucket of buckets) {
      const date = new Date(parseInt(bucket.startTimeMillis)).toISOString().split("T")[0];
      
      let steps = 0;
      let calories = 0;
      let heartRateSum = 0;
      let hrCount = 0;
      let distanceKm = 0;
      
      for (const dataset of bucket.dataset) {
        for (const point of dataset.point) {
          for (const val of point.value) {
            if (dataset.dataSourceId.includes("step_count")) steps += val.intVal || 0;
            if (dataset.dataSourceId.includes("calories")) calories += val.fpVal || 0;
            if (dataset.dataSourceId.includes("heart_rate")) {
              heartRateSum += val.fpVal || 0;
              hrCount++;
            }
            if (dataset.dataSourceId.includes("distance")) distanceKm += (val.fpVal || 0) / 1000;
          }
        }
      }
      
      if (steps > 0 || calories > 0 || distanceKm > 0 || hrCount > 0) {
        await DailyHealthLog.findOneAndUpdate(
          { userId: user._id, date },
          {
            $inc: { 
              steps: steps, 
              distance: Number(distanceKm.toFixed(2)), 
              caloriesBurned: Math.round(calories)
            },
            $set: { 
              source: "google_fit"
            }
          },
          { upsert: true }
        );
        
        // Update avg heart rate if any
        if (hrCount > 0) {
          const avgHr = Math.round(heartRateSum / hrCount);
          await DailyHealthLog.findOneAndUpdate(
            { userId: user._id, date },
            { $set: { heartRateAvg: avgHr } }
          );
        }
        
        daysSynced++;
      }
    }
    
    res.json({ message: "Google Fit synced successfully", days: daysSynced });
    
  } catch (err) {
    console.error("Sync Error:", err.response?.data || err.message);
    res.status(500).json({ message: "Google Fit sync failed" });
  }
};
