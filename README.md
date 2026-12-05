# Resume-Builder

A full-stack MERN resume builder with a shared workspace, saved resume versions, a live preview, and job-description keyword matching. No sign-in or sign-up is required.

> **Shared access:** Anyone who can reach this app can view, edit, and delete every saved resume. The API binds to `127.0.0.1` by default. Keep it on a trusted machine/network; if you expose it beyond localhost, put it behind a trusted private network or access-control gateway. Do not expose the unauthenticated API directly to the public internet.

## Requirements

- Node.js 20 or newer
- MongoDB running locally, or a MongoDB Atlas connection string

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to your local MongoDB URI or Atlas connection string.
3. Install dependencies and start the React client and Express API:

   ```sh
   npm install
   npm run dev
   ```

4. Open <http://127.0.0.1:5173>.

The client uses Vite's `/api` development proxy to talk to Express. MongoDB connection settings use Mongoose's standard pool defaults; the project does not assume production traffic or tune pool sizes without workload data.
If PowerShell blocks the `npm` script under your execution policy, use `npm.cmd` for the commands above (for example, `npm.cmd run dev`).

## Production build

```sh
npm run build
NODE_ENV=production npm start
```

In PowerShell, set the environment variable with `$env:NODE_ENV = "production"` before `npm.cmd start`. For container hosting, set `HOST=0.0.0.0` only when the app is protected by a trusted network or access-control gateway. Terminate HTTPS at your hosting platform or reverse proxy.

## App structure

- `client/` — React and Vite application.
- `server/` — Express API, shared resume persistence, and job-match service.
- `server/models/` — Mongoose resume model. A resume and its bounded experience, education, and skills arrays are stored together because the editor loads and saves them as one document.
- `server/test/` — Node tests for job-match behavior.

Resume records are shared in the configured MongoDB database and there are no user accounts or per-user access controls. Job matching runs in the app server and reports overlapping keywords; it is a guidance tool, not an external AI service or an employment guarantee.

Importing a PDF extracts selectable text in the browser and makes a new editable resume; scanned PDFs require OCR and extracted fields should be reviewed. Use **Save as PDF** to open the browser print dialog and choose its PDF destination.

Run the focused checks with `npm test` and create the frontend production bundle with `npm run build`.

## Split deployment: Vercel frontend + Render API + MongoDB Atlas

The default production setup serves both the frontend and API from one Render web service. To host the frontend on Vercel instead:

1. Deploy the Express app to Render with `npm ci && npm run build` as the build command and `npm start` as the start command. Set `NODE_ENV=production`, `HOST=0.0.0.0`, and `MONGODB_URI` in Render. For `CLIENT_ORIGINS`, enter the exact Vercel origin, such as `https://your-project.vercel.app`; add custom domains as comma-separated origins. Render supplies `PORT`.
2. Deploy this repository to Vercel from the directory containing `package.json`. Use `npm run build` as the build command and `dist` as the output directory.
3. In Vercel, set `VITE_API_URL` to the Render API origin, such as `https://your-service.onrender.com` (no trailing slash), for Production and any Preview environments that should connect to the API. Redeploy after setting it.

The API responds to browser CORS requests only for exact origins listed in `CLIENT_ORIGINS`. This is a browser policy, not authentication: the API and shared resume data remain accessible to direct clients. Do not expose real personal resume data publicly without protecting the API with authentication or a trusted access-control gateway.
