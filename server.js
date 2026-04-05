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
 
// ── EMAIL DRIP AGENT ──
const DRIP_EMAILS = {
  en: [
    {
      subject: "What Fintor is building for you 👀",
      body: `Hey!
 
Just wanted to give you a quick peek at what's coming when Fintor launches.
 
Here's what you'll get on day one:
 
📊 A personalized financial plan built by AI — based on your income, goals, and risk tolerance
🔥 A daily streak system that keeps you building better money habits
💬 An AI advisor you can ask anything, anytime
📈 Real-time portfolio tracking across all your investments
 
We're putting the finishing touches on everything and you'll be one of the first to get access.
 
Stay tuned — it's going to be worth the wait.
 
— Jackson at Fintor`
    },
    {
      subject: "Fintor launches soon — here's your reminder 🚀",
      body: `Hey!
 
Just a quick note to let you know we're in the final stretch before Fintor hits the App Store.
 
As an early waitlist member, you'll get access before anyone else.
 
One thing people keep asking us: "Is this really free?"
 
Yes — Fintor is free to start. No credit card, no catch. We believe everyone deserves a financial mentor, not just people who can afford one.
 
See you at launch 👋
 
— Jackson at Fintor`
    }
  ],
  es: [
    {
      subject: "Lo que Fintor está construyendo para ti 👀",
      body: `¡Hola!
 
Solo quería darte un vistazo rápido de lo que viene cuando Fintor lance.
 
Esto es lo que tendrás desde el primer día:
 
📊 Un plan financiero personalizado creado por IA — basado en tus ingresos, metas y tolerancia al riesgo
🔥 Un sistema de racha diaria que te ayuda a construir mejores hábitos financieros
💬 Un asesor de IA al que puedes preguntarle cualquier cosa, en cualquier momento
📈 Seguimiento de portafolio en tiempo real
 
Estamos dando los últimos toques y tú serás uno de los primeros en tener acceso.
 
Mantente al tanto — valdrá la pena la espera.
 
— Jackson de Fintor`
    },
    {
      subject: "Fintor lanza pronto — tu recordatorio 🚀",
      body: `¡Hola!
 
Solo una nota rápida para avisarte que estamos en la recta final antes de que Fintor llegue al App Store.
 
Como miembro anticipado de la lista de espera, tendrás acceso antes que nadie.
 
Algo que la gente nos pregunta: "¿Es realmente gratis?"
 
Sí — Fintor es gratis para empezar. Sin tarjeta de crédito, sin trampa. Creemos que todos merecen un mentor financiero, no solo quienes pueden pagarlo.
 
Nos vemos en el lanzamiento 👋
 
— Jackson de Fintor`
    }
  ]
};
 
// Drip cron — runs every hour
setInterval(async () => {
  try {
    const now = new Date().toISOString();
    const { data: users, error } = await supabase
      .from('waitlist')
      .select('*')
      .lte('next_drip_at', now)
      .lte('drip_step', 2);
 
    if (error || !users?.length) return;
 
    for (const user of users) {
      const lang = user.language === 'es' ? 'es' : 'en';
      const stepIndex = user.drip_step - 1;
      const email = DRIP_EMAILS[lang][stepIndex];
      if (!email) continue;
 
      await resend.emails.send({
        from: 'Jackson at Fintor <hello@getfintor.com>',
        to: user.email,
        subject: email.subject,
        text: email.body,
      });
 
      const nextStep = user.drip_step + 1;
      const nextDays = user.drip_step === 1 ? 4 : null;
      await supabase
        .from('waitlist')
        .update({
          drip_step: nextStep,
          next_drip_at: nextDays
            ? new Date(Date.now() + nextDays * 24 * 60 * 60 * 1000).toISOString()
            : null,
        })
        .eq('id', user.id);
 
      console.log(`Drip email ${user.drip_step} sent to ${user.email}`);
    }
  } catch (e) {
    console.log('Drip agent error:', e.message);
  }
}, 60 * 60 * 1000);
 
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Fintor server running on port ${PORT}`);
});