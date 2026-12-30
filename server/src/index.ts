import { app } from './app.js';

// Hosts such as Render set PORT themselves; 4000 is only the local default.
const port = Number(process.env.PORT) || 4000;

// Express 5 reports startup failures (for example, the port is already in use)
// through this callback instead of throwing, so the error must be handled here.
app.listen(port, (error) => {
  if (error) {
    console.error(`Server failed to start on port ${port}:`, error.message);
    process.exit(1);
  }

  console.log(`Server listening on http://localhost:${port}`);
});
