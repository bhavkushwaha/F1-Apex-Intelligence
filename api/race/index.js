import { getMeetings } from "../_lib/queryHandlers.js";

export default async function handler(_req, res) {
  try {
    const meetings = await getMeetings();
    res.status(200).json({ meetings });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || "Unexpected server error" });
  }
}
