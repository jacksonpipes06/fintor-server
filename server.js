
Copy

const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const { Resend } = require('resend');
 
const app = express();
app.use(cors());
app.use(express.json());
 
const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
const resend = new Resend(process.env.RESEND_KEY);
 
// ── CHAT ──
app.post('/chat', async (req, res) => {
  console.log('Request received');
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 2000,
        system: req.body.system,
        messages: req.body.messages,
      }),
    });
    const data = await response.json();
    console.log('Anthropic status:', response.status);
    if (data.error) console.log('Anthropic error:', data.error);
    res.json(data);
  } catch (e) {
    console.log('Server error:', e.message);
    res.status(500).json({ error: e.message });
  }
});
 
// ── WAITLIST ──
app.post('/waitlist', async (req, res) => {
  const { email, language = 'en' } = req.body;
 
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Invalid email' });
  }
 
  try {
    // Save to Supabase
    const { error: dbError } = await supabase
      .from('waitlist')
      .insert({ email, language });
 
    if (dbError) {
      if (dbError.code === '23505') {
        return res.status(409).json({ error: 'Already on the waitlist' });
      }
      throw dbError;
    }
 
    // Generate welcome email with Claude
    const aiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 500,
        messages: [{
          role: 'user',
          content: `Write a short, warm, and exciting welcome email for someone who just joined the Fintor waitlist. Fintor is an AI-powered personal finance app that gives users a personalized financial plan, daily AI coaching, portfolio tracking, and a daily streak system. It works in both English and Spanish. The email should be casual, friendly, and make them feel excited about the launch. It should be from "Jackson at Fintor". Keep it under 150 words. Do not include a subject line. Language: ${language === 'es' ? 'Spanish' : 'English'}.`
        }]
      }),
    });
 
    const aiData = await aiResponse.json();
    const emailBody = aiData.content?.[0]?.text || 'Welcome to Fintor! We\'re excited to have you on the waitlist. We\'ll be in touch soon.\n\n— Jackson at Fintor';
 
    // Send welcome email via Resend
    await resend.emails.send({
      from: 'Jackson at Fintor <hello@getfintor.com>',
      to: email,
      subject: language === 'es' ? '¡Bienvenido a Fintor! 🚀' : 'Welcome to Fintor! 🚀',
      text: emailBody,
    });
 
    console.log('Waitlist signup:', email);
    res.json({ success: true });
 
  } catch (e) {
    console.log('Waitlist error:', e.message);
    res.status(500).json({ error: e.message });
  }
});
 
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Fintor server running on port ${PORT}`);
});
 