// Sends one email through Brevo. Used by server.js (sign-in links) and campaign.js.
const { BREVO_API_KEY, MAIL_FROM = 'tv@ehfservices.com', MAIL_FROM_NAME = 'Hassle Free TV' } = process.env;
export const mailOn = !!BREVO_API_KEY;

export async function sendMail(to, subject, html, text, headers) {
  if (!BREVO_API_KEY) { console.log(`[mail disabled] to=${to} subject="${subject}"\n${text}`); return; }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: { name: MAIL_FROM_NAME, email: MAIL_FROM }, to: [{ email: to }], subject, htmlContent: html, textContent: text,
      ...(headers && { headers }) })
  });
  if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 300)}`);
}
