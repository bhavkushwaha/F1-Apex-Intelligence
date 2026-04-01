import { getSessionReplay } from "../../_lib/queryHandlers.js";

export default async function handler(req, res) {
  try {
    const data = await getSessionReplay(req.query.id);
    res.status(200).json(data);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || "Unexpected server error" });
  }
}
