// C:\websites\lewisgroup\server\intake.js
const fs = require('fs');
const path = require('path');
const SAVE_DIR = 'C:/websites/lewisgroup/other/applicantdocs'; // keep in sync with index.js
fs.mkdirSync(SAVE_DIR, { recursive: true });

function safe(s){ return (s||'').toString().trim().replace(/[^a-z0-9_. -]+/gi, '_'); }

module.exports = (req, res) => {
  try {
    const b = req.body || {};
    if (!b.firstName || !b.lastName || !b.email) {
      return res.status(400).json({ ok: false, error: 'missing required fields (firstName, lastName, email)' });
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fullName = `${b.firstName} ${b.middleInitial || ''} ${b.lastName}`.replace(/\s+/g, ' ').trim();
    const fileName = `${stamp}__${safe(fullName)}__${safe(b.email)}__intake.txt`;

    const body = [
      'Candidate Intake Record',
      '=======================',
      `Timestamp: ${b.ts || new Date().toISOString()}`,
      '',
      '# Personal',
      `Name: ${fullName}`,
      `Email: ${b.email}`,
      `Phone: ${b.phone || ''}`,
      `Address: ${b.address || ''}`,
      `City/State/Zip: ${b.city || ''}, ${b.state || ''} ${b.zip || ''}`,
      `DOB: ${b.dob || ''}`,
      '',
      '# Identity / Background',
      `State ID #: ${b.stateIdNumber || ''}`,
      `Issuing State: ${b.issuingState || ''}`,
      `SSN: ${b.ssn || ''}`,
      `Mother's Maiden Name: ${b.mothersMaidenName || ''}`,
      `Field 5: ${b.field5 || ''}`,
      '',
      '# Pre-screen',
      ...(b.prescreen ? Object.entries(b.prescreen).map(([k,v]) => `- ${k}: ${v}`) : ['- (none)']),
      '',
      '# Job / Requisition',
      ...(b.job ? [
        `Title: ${b.job.title || ''}`,
        `Req ID: ${b.job.reqId || ''}`,
        `Job ID: ${b.job.jobId || ''}`,
        `Category: ${b.job.category || ''}`,
        `Company EID: ${b.job.companyEid || ''}`
      ] : [])
    ].join('\n');

    const filePath = path.join(SAVE_DIR, fileName);
    fs.writeFileSync(filePath, body, 'utf8');
    res.json({ ok: true, savedTo: filePath, url: '/applicantdocs/' + path.basename(filePath) });
  } catch (err) {
    console.error('[intake] error:', err);
    res.status(500).json({ ok: false, error: 'server_error' });
  }
};
