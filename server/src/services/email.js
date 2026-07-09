const { Resend } = require('resend');
const logger = require('../config/logger');

let resend;
try {
  resend = new Resend(process.env.RESEND_API_KEY);
} catch (err) {
  logger.warn('Resend not configured; email delivery disabled.');
  resend = {
    emails: {
      send: async ({ from, to, subject, html }) => {
        logger.warn(`Skipped email to ${to}: ${subject}`);
        return { ok: false, skipped: true };
      },
    },
  };
}
const FROM = `${process.env.EMAIL_FROM_NAME} <${process.env.EMAIL_FROM}>`;
const CLIENT = process.env.CLIENT_URL;

// ── Email Template Base ───────────────────────────────────────────────────────
const baseTemplate = (content) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CollabBoard</title>
</head>
<body style="margin:0;padding:0;background:#F1F5F9;font-family:'Inter',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9;padding:40px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">
          <!-- Logo Header -->
          <tr>
            <td style="background:#6366F1;border-radius:12px 12px 0 0;padding:28px 40px;text-align:center;">
              <span style="color:#ffffff;font-size:24px;font-weight:700;letter-spacing:-0.5px;">
                ◈ CollabBoard
              </span>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="background:#ffffff;padding:40px;border-left:1px solid #E2E8F0;border-right:1px solid #E2E8F0;">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:0 0 12px 12px;padding:24px 40px;text-align:center;">
              <p style="margin:0 0 8px;color:#94A3B8;font-size:13px;">
                © ${new Date().getFullYear()} CollabBoard. All rights reserved.
              </p>
              <p style="margin:0;color:#94A3B8;font-size:12px;">
                <a href="${CLIENT}/settings" style="color:#6366F1;text-decoration:none;">Manage notifications</a>
                &nbsp;·&nbsp;
                <a href="${CLIENT}/settings?tab=account" style="color:#6366F1;text-decoration:none;">Unsubscribe</a>
                &nbsp;·&nbsp;
                <a href="${CLIENT}/privacy" style="color:#6366F1;text-decoration:none;">Privacy Policy</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const ctaButton = (text, url) => `
  <a href="${url}" style="display:inline-block;background:#6366F1;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;padding:14px 32px;border-radius:8px;margin:24px 0;letter-spacing:0.2px;">${text}</a>
`;

const divider = () => `<hr style="border:none;border-top:1px solid #E2E8F0;margin:28px 0;">`;

const heading = (text) => `<h2 style="margin:0 0 8px;color:#1E293B;font-size:24px;font-weight:700;">${text}</h2>`;

const body = (text) => `<p style="color:#475569;font-size:15px;line-height:1.7;margin:0 0 16px;">${text}</p>`;

const notice = (text) => `<p style="background:#FEF3C7;border:1px solid #F59E0B;border-radius:8px;padding:12px 16px;color:#92400E;font-size:13px;margin:16px 0;">${text}</p>`;

// ── Send Helper ───────────────────────────────────────────────────────────────
const send = async ({ to, subject, html }) => {
  try {
    const result = await resend.emails.send({ from: FROM, to, subject, html });
    logger.info(`Email sent to ${to}: ${subject}`);
    return result;
  } catch (err) {
    logger.error(`Email send failed to ${to}: ${err.message}`);
    throw err;
  }
};

// ── 1. Welcome Email ──────────────────────────────────────────────────────────
const sendWelcomeEmail = (user) => send({
  to: user.email,
  subject: 'Welcome to CollabBoard 🎉',
  html: baseTemplate(`
    ${heading(`Welcome, ${user.name}!`)}
    ${body('Your account is ready. You can now create whiteboards, collaborate in real-time, and organise your notes — all in one place.')}
    ${divider()}
    <p style="color:#475569;font-size:14px;margin:0 0 8px;font-weight:600;">Get started in 3 steps:</p>
    <table style="width:100%;margin:12px 0;">
      <tr><td style="padding:8px 0;color:#475569;font-size:14px;">✅ &nbsp;<strong>Create your first board</strong></td></tr>
      <tr><td style="padding:8px 0;color:#475569;font-size:14px;">👥 &nbsp;<strong>Invite a teammate</strong></td></tr>
      <tr><td style="padding:8px 0;color:#475569;font-size:14px;">🔗 &nbsp;<strong>Share a board publicly</strong></td></tr>
    </table>
    ${ctaButton('Go to Dashboard', `${CLIENT}/dashboard`)}
  `),
});

// ── 2. Email Verification ─────────────────────────────────────────────────────
const sendVerificationEmail = (user, token) => send({
  to: user.email,
  subject: 'Verify your CollabBoard email',
  html: baseTemplate(`
    ${heading('Verify your email address')}
    ${body(`Hi ${user.name}, click the button below to verify your email. This link expires in <strong>24 hours</strong>.`)}
    ${ctaButton('Verify Email Address', `${CLIENT}/auth/verify-email/${token}`)}
    ${divider()}
    ${notice('If you didn\'t create an account, you can safely ignore this email.')}
  `),
});

// ── 3. Password Reset ─────────────────────────────────────────────────────────
const sendPasswordResetEmail = (user, token) => send({
  to: user.email,
  subject: 'Reset your CollabBoard password',
  html: baseTemplate(`
    ${heading('Reset your password')}
    ${body(`Hi ${user.name}, we received a request to reset your password. Click the button below — this link expires in <strong>1 hour</strong>.`)}
    ${ctaButton('Reset Password', `${CLIENT}/auth/reset-password/${token}`)}
    ${divider()}
    ${notice('If you didn\'t request this, please secure your account immediately and contact support.')}
  `),
});

// ── 4. Login Alert ────────────────────────────────────────────────────────────
const sendLoginAlertEmail = (user, ip, userAgent) => send({
  to: user.email,
  subject: 'New login to your CollabBoard account',
  html: baseTemplate(`
    ${heading('New login detected')}
    ${body(`Your CollabBoard account was just accessed from a new location or device.`)}
    <table style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:16px 20px;width:100%;margin:16px 0;">
      <tr><td style="color:#94A3B8;font-size:13px;padding:4px 0;">IP Address</td><td style="color:#1E293B;font-size:13px;font-weight:500;text-align:right;">${ip}</td></tr>
      <tr><td style="color:#94A3B8;font-size:13px;padding:4px 0;">Device</td><td style="color:#1E293B;font-size:13px;font-weight:500;text-align:right;">${(userAgent || '').substring(0, 60)}</td></tr>
      <tr><td style="color:#94A3B8;font-size:13px;padding:4px 0;">Time</td><td style="color:#1E293B;font-size:13px;font-weight:500;text-align:right;">${new Date().toUTCString()}</td></tr>
    </table>
    ${ctaButton('Secure My Account', `${CLIENT}/dashboard/settings`)}
    ${notice('If this was you, no action needed. If not, change your password immediately.')}
  `),
});

// ── 5. Magic Link ─────────────────────────────────────────────────────────────
const sendMagicLinkEmail = (user, token) => send({
  to: user.email,
  subject: 'Your CollabBoard magic link',
  html: baseTemplate(`
    ${heading('Sign in with one click')}
    ${body('Click the button below to sign in instantly. This link expires in <strong>15 minutes</strong> and can only be used once.')}
    ${ctaButton('Sign In to CollabBoard', `${CLIENT}/auth/magic-link/${token}`)}
    ${notice('If you didn\'t request this link, you can safely ignore it.')}
  `),
});

// ── 6. Payment Receipt ────────────────────────────────────────────────────────
const sendPaymentReceiptEmail = (user, payment) => send({
  to: user.email,
  subject: `CollabBoard payment receipt — $${(payment.amount / 100).toFixed(2)}`,
  html: baseTemplate(`
    ${heading('Payment received ✓')}
    ${body(`Thank you, ${user.name}. Your payment has been processed successfully.`)}
    <table style="width:100%;border-collapse:collapse;margin:20px 0;">
      <tr style="background:#F8FAFC;"><td style="padding:10px 16px;font-size:13px;color:#94A3B8;border:1px solid #E2E8F0;">Plan</td><td style="padding:10px 16px;font-size:14px;color:#1E293B;font-weight:600;border:1px solid #E2E8F0;text-align:right;">${payment.plan?.toUpperCase()} Plan</td></tr>
      <tr><td style="padding:10px 16px;font-size:13px;color:#94A3B8;border:1px solid #E2E8F0;">Amount</td><td style="padding:10px 16px;font-size:14px;color:#1E293B;font-weight:600;border:1px solid #E2E8F0;text-align:right;">$${(payment.amount / 100).toFixed(2)} ${payment.currency?.toUpperCase()}</td></tr>
      <tr style="background:#F8FAFC;"><td style="padding:10px 16px;font-size:13px;color:#94A3B8;border:1px solid #E2E8F0;">Status</td><td style="padding:10px 16px;font-size:14px;color:#10B981;font-weight:600;border:1px solid #E2E8F0;text-align:right;">Succeeded</td></tr>
      <tr><td style="padding:10px 16px;font-size:13px;color:#94A3B8;border:1px solid #E2E8F0;">Date</td><td style="padding:10px 16px;font-size:14px;color:#1E293B;font-weight:600;border:1px solid #E2E8F0;text-align:right;">${new Date().toLocaleDateString()}</td></tr>
    </table>
    ${ctaButton('View Billing History', `${CLIENT}/dashboard/billing`)}
  `),
});

// ── 7. Subscription Upgrade ───────────────────────────────────────────────────
const sendSubscriptionUpgradeEmail = (user, plan) => send({
  to: user.email,
  subject: `You're now on the ${plan} plan! 🚀`,
  html: baseTemplate(`
    ${heading(`Welcome to CollabBoard ${plan}!`)}
    ${body(`Your plan has been upgraded to <strong>${plan}</strong>. All premium features are now unlocked.`)}
    ${ctaButton('Explore Your Features', `${CLIENT}/dashboard`)}
  `),
});

// ── 8. Subscription Cancelled ─────────────────────────────────────────────────
const sendSubscriptionCancelledEmail = (user) => send({
  to: user.email,
  subject: 'Your CollabBoard subscription has been cancelled',
  html: baseTemplate(`
    ${heading('Subscription cancelled')}
    ${body('Your CollabBoard Pro subscription has been cancelled. You\'ll retain access until the end of your billing period.')}
    ${notice('If you change your mind, you can reactivate anytime from your billing page.')}
    ${ctaButton('Reactivate Subscription', `${CLIENT}/dashboard/billing`)}
  `),
});

// ── 9. Team Invite ────────────────────────────────────────────────────────────
const sendTeamInviteEmail = ({ email, inviterName, teamName, inviteToken, role }) => send({
  to: email,
  subject: `${inviterName} invited you to join ${teamName} on CollabBoard`,
  html: baseTemplate(`
    ${heading(`You're invited to ${teamName}`)}
    ${body(`<strong>${inviterName}</strong> has invited you to join the <strong>${teamName}</strong> team on CollabBoard as a <strong>${role}</strong>.`)}
    ${ctaButton('Accept Invitation', `${CLIENT}/auth/register?invite=${inviteToken}`)}
    ${notice('This invitation expires in 7 days.')}
  `),
});

// ── 10. Board Shared ──────────────────────────────────────────────────────────
const sendBoardSharedEmail = ({ recipientEmail, senderName, boardTitle, shareUrl }) => send({
  to: recipientEmail,
  subject: `${senderName} shared a board with you`,
  html: baseTemplate(`
    ${heading(`"${boardTitle}" was shared with you`)}
    ${body(`<strong>${senderName}</strong> has shared a collaborative whiteboard with you on CollabBoard.`)}
    ${ctaButton('Open Board', shareUrl)}
  `),
});

// ── 11. Account Deletion ──────────────────────────────────────────────────────
const sendAccountDeletionEmail = (user) => send({
  to: user.email,
  subject: 'Your CollabBoard account has been deleted',
  html: baseTemplate(`
    ${heading('Account deleted')}
    ${body(`Hi ${user.name}, your CollabBoard account and all associated data have been permanently deleted as requested.`)}
    ${body('If this was a mistake, please contact our support team within 7 days — we may be able to restore your data.')}
    <p style="color:#475569;font-size:14px;margin:16px 0;">Contact support: <a href="mailto:support@collabboard.app" style="color:#6366F1;">support@collabboard.app</a></p>
  `),
});

module.exports = {
  sendWelcomeEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendLoginAlertEmail,
  sendMagicLinkEmail,
  sendPaymentReceiptEmail,
  sendSubscriptionUpgradeEmail,
  sendSubscriptionCancelledEmail,
  sendTeamInviteEmail,
  sendBoardSharedEmail,
  sendAccountDeletionEmail,
};
