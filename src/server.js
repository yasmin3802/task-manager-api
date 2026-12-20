import app from "./app.js";
import { load } from "./db.js";

await load();

const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
