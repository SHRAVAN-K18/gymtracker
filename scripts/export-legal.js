#!/usr/bin/env node
// Builds the public legal website (site/) from src/content/legal.ts, so the
// website and the app always show the same text. Razorpay asks for a site with
// Terms, Privacy, Refunds and Contact pages before activating an account.
//
//   node scripts/export-legal.js      → writes site/*.html
// Host the site/ folder anywhere static (GitHub Pages, Netlify, Cloudflare Pages).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'src/content/legal.ts'), 'utf8');

const detailsBlock = source.match(/LEGAL_DETAILS = \{([\s\S]*?)\};/)[1];
const details = Object.fromEntries([...detailsBlock.matchAll(/(\w+): '([^']*)'/g)].map((m) => [m[1], m[2]]));
const doc = (name) => source.match(new RegExp(`const ${name} = \`([\\s\\S]*?)\`;`))[1];

const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fill = (s) => s.trim().replace(/\{\{(\w+)\}\}/g, (_, k) => details[k] ?? `{{${k}}}`);

function toHtml(text) {
  const out = [];
  let list = false;
  for (const line of fill(text).split('\n')) {
    if (line.startsWith('- ')) {
      if (!list) out.push('<ul>');
      list = true;
      out.push(`<li>${escape(line.slice(2))}</li>`);
      continue;
    }
    if (list) out.push('</ul>');
    list = false;
    if (line.startsWith('## ')) out.push(`<h2>${escape(line.slice(3))}</h2>`);
    else if (line.trim()) out.push(`<p>${escape(line)}</p>`);
  }
  if (list) out.push('</ul>');
  return out.join('\n');
}

const pages = [
  ['terms', 'Terms & Conditions', toHtml(doc('TERMS'))],
  ['privacy', 'Privacy Policy', toHtml(doc('PRIVACY'))],
  ['refunds', 'Refunds & Cancellation', toHtml(doc('REFUNDS'))],
  [
    'contact',
    'Contact',
    toHtml(`Questions, support, refunds or complaints:\n\n{{OWNER}}\n{{ADDRESS}}\nEmail: {{EMAIL}}\nGrievance officer: {{GRIEVANCE_OFFICER}}`),
  ],
];

const nav = pages.map(([slug, title]) => `<a href="${slug}.html">${escape(title)}</a>`).join(' · ');
const layout = (title, body) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · ${escape(details.APP)}</title>
<style>
  body { margin: 0; background: #0b0b0b; color: #9a9a9a; font: 16px/1.6 system-ui, -apple-system, sans-serif; }
  main { max-width: 720px; margin: 0 auto; padding: 48px 24px; }
  h1, h2 { color: #fff; } h1 { font-size: 32px; margin: 0 0 24px; } h2 { font-size: 18px; margin-top: 32px; }
  a { color: #fff; } nav { margin-bottom: 40px; font-size: 14px; }
  .brand { color: #fff; font-weight: 800; letter-spacing: 2px; text-decoration: none; }
</style>
</head>
<body><main>
<nav><a class="brand" href="index.html">${escape(details.APP.toUpperCase())}</a><br>${nav}</nav>
<h1>${escape(title)}</h1>
${body}
</main></body>
</html>
`;

const outDir = path.join(root, 'site');
fs.mkdirSync(outDir, { recursive: true });
for (const [slug, title, body] of pages) fs.writeFileSync(path.join(outDir, `${slug}.html`), layout(title, body));
fs.writeFileSync(
  path.join(outDir, 'index.html'),
  layout(details.APP, `<p>Log your sets and see your progress.</p>\n<p>Premium: ${escape(details.MONTHLY_PRICE)} per month or ${escape(details.YEARLY_PRICE)} per year.</p>`)
);

const missing = Object.entries(details).filter(([, v]) => v.startsWith('['));
console.log(`Wrote ${pages.length + 1} pages to site/`);
if (missing.length) console.log(`Still to fill in src/content/legal.ts: ${missing.map(([k]) => k).join(', ')}`);
