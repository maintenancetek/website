// Express backend for LewisGroup site — /other holds HTML + applicantdocs


const cors = require('cors');
const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const app = express();

app.set('trust proxy', true);

app.use((req,res,next)=>{ console.log(`[REQ] ${req.method} ${req.url}`); next(); });
app.use(express.json());

// --- Path setup ---


const ROOT = path.resolve(__dirname, '..');                    // root (one up from /server)
const PUBLIC_DIR = path.join(ROOT, 'other');                   // where index.html/apply.html live
const DOCS_DIR = path.join(PUBLIC_DIR, 'applicantdocs');       // uploads live under /other/applicantdocs

// Ensure upload folder exists
fs.mkdirSync(DOCS_DIR, { recursive: true });

// --- Middleware ---
app.use(express.json({ limit: '2mb' }));




app.use(express.urlencoded({ extended: true }));

app.use(express.static(path.join(__dirname, '../other')));

// Serve static frontend
app.use(express.static(PUBLIC_DIR, { extensions: ['html'] }));

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '127.0.0.1';



const server = app.listen(PORT, HOST, ()  => {
  console.log('──────────────────────────────────────────────');
  console.log(`✅ Server listening on ${HOST}:${PORT}`);
  console.log(`   Static root: ${PUBLIC_DIR}`);
  console.log(`   Docs dir   : ${DOCS_DIR}`);
  console.log('──────────────────────────────────────────────');

// health check
app.get('/healthz', (req, res) => res.type('text/plain').send('ok'));


});

app.use((req, res, next) => {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  console.log(`[REQ] ${req.method} ${req.url} - From ${ip} - Origin: ${req.headers.origin || ''}`);
  next();
});

// CORS: allow cross-origin (only for testing while you diagnose)
try {
  const cors = require('cors');
  app.use(cors({ origin: true, credentials: true }));
} catch (e) {
  console.warn('cors not installed (npm i cors) — skipping');
}


// --- Multer for uploads ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, DOCS_DIR); // saves to /other/applicantdocs
  },
  filename: (req, file, cb) => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safeName = file.originalname.replace(/[^\w.\-]/g, '_');
    cb(null, `${timestamp}_${safeName}`);
  }
});

const upload = multer({ storage });

// --- Upload route (single, canonical) ---
app.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, error: 'NO_FILE' });
  const type = String(req.query.type || 'file').toLowerCase();
  const url  = `/applicantdocs/${encodeURIComponent(req.file.filename)}`; // static-served
  console.log(`[UPLOAD] ${type} -> ${url}`);
  return res.json({ ok: true, type, filename: req.file.filename, url });
});




// CORS: allow all origins (safe here because same-origin is used in practice)
app.use(cors());

// Make sure JSON bodies are parsed for /intake/record
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Optional but useful: log requests loudly
app.use((req, res, next) => {
  console.log(`[REQ] ${req.method} ${req.url} - Origin: ${req.headers.origin || ''} - UA: ${req.headers['user-agent'] || ''}`);
  next();
});








// --- Intake record route ---
app.post('/intake/record', (req, res) => {
  try {
    const b = req.body || {};
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const last = (b.lastName || 'anon').replace(/[^\w.-]+/g, '_');
    const outName = `intake_${ts}_${last}.txt`;
    const outPath = path.join(DOCS_DIR, outName);

    const lines = [
      `# Applicant`,
      `First Name: ${b.firstName || ''}`,
      `Middle Initial: ${b.middleInitial || ''}`,
      `Last Name: ${b.lastName || ''}`,
      `Email: ${b.email || ''}`,
      `Phone: ${b.phone || ''}`,
      `Address: ${b.address || ''}`,
      `City: ${b.city || ''}`,
      `State: ${b.state || ''}`,
      `Zip: ${b.zip || ''}`,
      '',
      `# Identity`,
      `Date of Birth: ${b.dob || ''}`,
      `State ID #: ${b.stateIdNumber || ''}`,
      `Issuing State: ${b.issuingState || ''}`,
      `SSN: ${b.ssn || ''}`,
      `Mother's Maiden Name: ${b.mothersMaidenName || ''}`,
      `Field 5: ${b.field5 || ''}`,
      '',
      `# Created: ${new Date().toString()}`,
      ''
    ];
// ---- global crash logs so you see failures before listen
process.on('uncaughtException', (e) => console.error('UNCAUGHT', e));
process.on('unhandledRejection', (e) => console.error('UNHANDLED', e));

// ---- start server (bind all interfaces for NAT port-forward)



server.on('error', (err) => {
  console.error('❌ server.listen error:', err && err.message);
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. See step 3 below to free it.`);
  }
});
    fs.writeFile(outPath, lines.join('\n'), (err) => {
      if (err) {
        console.error('Intake write error:', err);
        return res.status(500).json({ ok: false, error: 'WRITE_FAILED' });
      }
      res.json({ ok: true, saved: outName });
    });
  } catch (e) {
    console.error('Intake error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }


});

