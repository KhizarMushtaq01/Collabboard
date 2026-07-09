import { Resend } from 'resend';
const resend = new Resend(process.env.RESEND_API_KEY);

// Rate limiting (optional, but recommended)
import rateLimit from 'express-rate-limit';
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 messages per IP per hour
  message: 'Too many messages from this IP, please try again later.'
});

app.post('/api/contact', contactLimiter, async (req, res) => {
  const { name, email, subject, message } = req.body;

  // Validate input (you can reuse the same Zod schema)
  // ...

  try {
    await resend.emails.send({
      from: 'Contact Form <contact@yourdomain.com>',
      to: 'support@yourdomain.com',
      reply_to: email,
      subject: `[CollabBoard] ${subject}`,
      html: `
        <h3>New contact message</h3>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <p><strong>Message:</strong><br/>${message}</p>
      `,
    });
    res.status(200).json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to send email' });
  }
});