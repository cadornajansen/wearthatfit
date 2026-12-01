export const founderPassArtwork = "/brand/founder-pass.jpg"

export function invitationTitle(displayName?: string | null): string {
  const first = displayName?.trim().split(/\s+/)[0]
  return first && /^[\p{L}\p{M}][\p{L}\p{M}’'-]{0,23}$/u.test(first)
    ? `This one’s for you, ${first}.`
    : "This one’s for you."
}

export const founderThankYou =
  "Thanks for being one of the first to make a wardrobe here. Your next 30 days of Pro are on us."

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}

export function founderInvitationEmail(
  displayName: string | null,
  studioUrl: string,
  deadline: string
): { subject: string; text: string; html: string } {
  const title = invitationTitle(displayName)
  const terms = `Your pass ends ${deadline} (Manila time). No card or automatic renewal. Your saved outfits stay yours.`
  const note =
    "Pick a look you love, put it on this week’s planner, and keep track of the pieces you reach for again."
  const artwork = escapeHtml(new URL(founderPassArtwork, studioUrl).href)
  const link = escapeHtml(studioUrl)
  return {
    subject: "A Founder Pass for you, from WearThatFit",
    text: `${title}\n\n${founderThankYou}\n\n${note}\n\nOpen Studio: ${studioUrl}\n\n${terms}\n\nThe WearThatFit team`,
    // Mail clients need inline styles and a table layout. All essential copy is live text.
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f2f3ef;color:#252623;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">A thank-you for being here early. Enjoy 30 days of Pro on us.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fafaf7;border:1px solid #dedfd7;border-radius:20px">
<tr><td style="padding:10px 10px 0"><img src="${artwork}" width="458" alt="WearThatFit Founder Pass · 30 days of Pro" style="width:100%;max-width:458px;height:auto;display:block;border-radius:12px;color:#252623"></td></tr>
<tr><td style="padding:22px 24px 24px">
<h1 style="margin:0;color:#252623;font-size:29px;line-height:1.13;letter-spacing:-1.2px">${escapeHtml(title)}</h1>
<p style="margin:12px 0 0;font-size:16px;line-height:1.5">${founderThankYou}</p>
<p style="margin:10px 0 18px;color:#51544e;font-size:15px;line-height:1.5">${note}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#204fc8" style="border-radius:40px"><a href="${link}" style="display:inline-block;padding:13px 22px;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px">Open Studio &nbsp; →</a></td></tr></table>
<p style="margin:22px 0 0;padding-top:14px;border-top:1px solid #dedfd7;color:#555951;font-size:12px;line-height:1.6">${escapeHtml(terms)}</p>
</td></tr></table></td></tr></table></body></html>`,
  }
}
