import { getTelemetry } from "../_lib/queryHandlers.js";

export default async function handler(req, res) {
  try {
    const data = await getTelemetry(req.query.session_key, req.query.driver_number);
    res.status(200).json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || "Unexpected server error" });
  }
}
