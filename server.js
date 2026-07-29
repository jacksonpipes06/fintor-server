const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const { Resend } = require('resend');

const app = express();
app.use(cors());
app.use(express.json());

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
const resend = new Resend(process.env.RESEND_KEY);

const FINTOR_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6';

// ── EMAIL HELPERS ──
function emailShell(content, lang) {
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 32px 16px; }
  .wrapper { max-width: 580px; margin: 0 auto; }
  .email { background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 24px rgba(0,0,0,0.08); }
  .header { background: linear-gradient(135deg, #1e3a8a 0%, #2563eb 60%, #3b82f6 100%); padding: 32px 36px; }
  .logo-row { display: flex; align-items: center; gap: 8px; margin-bottom: 24px; }
  .logo-icon { width: 32px; height: 32px; background: rgba(255,255,255,0.15); border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 16px; }
  .logo-text { color: #fff; font-size: 17px; font-weight: 700; }
  .header-title { color: #fff; font-size: 22px; font-weight: 700; line-height: 1.3; }
  .header-sub { color: rgba(255,255,255,0.75); font-size: 13px; margin-top: 6px; }
  .body { padding: 32px 36px; }
  .greeting { font-size: 15px; font-weight: 600; color: #0f172a; margin-bottom: 14px; }
  .body-text { font-size: 14px; color: #475569; line-height: 1.75; margin-bottom: 16px; }
  .feature-item { display: flex; gap: 12px; padding: 12px 14px; background: #f8fafc; border-radius: 10px; margin-bottom: 8px; border: 1px solid #e2e8f0; }
  .feature-emoji { font-size: 18px; flex-shrink: 0; }
  .feature-text { font-size: 13px; color: #334155; line-height: 1.55; }
  .feature-text strong { color: #0f172a; display: block; margin-bottom: 2px; }
  .highlight { background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 10px; padding: 16px; margin: 20px 0; font-size: 13px; color: #1e40af; line-height: 1.65; }
  .highlight strong { color: #1e3a8a; }
  .cta-block { text-align: center; margin: 24px 0 8px; }
  .cta-btn { display: inline-block; background: linear-gradient(135deg, #2563eb, #3b82f6); color: #fff; font-size: 14px; font-weight: 600; padding: 13px 28px; border-radius: 10px; text-decoration: none; }
  .cta-sub { font-size: 11px; color: #94a3b8; margin-top: 8px; }
  .divider { height: 1px; background: #e2e8f0; margin: 22px 0; }
  .signature { font-size: 13px; color: #64748b; line-height: 1.65; }
  .signature strong { color: #0f172a; }
  .footer { background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 36px; text-align: center; }
  .footer-text { font-size: 11px; color: #94a3b8; line-height: 1.6; }
  .footer-link { color: #3b82f6; text-decoration: none; }
</style>
</head>
<body>
<div class="wrapper">
  <div class="email">
    ${content}
  </div>
</div>
</body>
</html>`;
}

function welcomeEmailHtml(lang) {
  const isEs = lang === 'es';
  const header = `
    <div class="header">
      <div class="logo-row">
        <div class="logo-icon">📈</div>
        <span class="logo-text">Fintor</span>
      </div>
      <div class="header-title">${isEs ? '¡Estás en la lista! 🎉' : "You're on the list! 🎉"}</div>
      <div class="header-sub">${isEs ? 'Bienvenido al waitlist de Fintor — llegaste temprano.' : 'Welcome to the Fintor waitlist — you\'re in early.'}</div>
    </div>`;

  const body = isEs ? `
    <div class="body">
      <p class="greeting">¡Hola!</p>
      <p class="body-text">Acabas de asegurar tu lugar en el waitlist de Fintor — eso significa que serás una de las primeras personas en tener acceso cuando lancemos.</p>
      <p class="body-text">Fintor es tu mentor financiero con IA. Aprende sobre ti, te construye un plan financiero personalizado y te guía todos los días — en inglés o español.</p>
      <div class="highlight">
        💡 <strong>¿Por qué Fintor?</strong> La mayoría de las apps financieras están hechas para gente que ya sabe lo que hace. Fintor está hecho para todos — incluyendo los 42M+ hispanohablantes en EE.UU. que han sido completamente ignorados por todas las demás apps.
      </div>
      <p class="body-text">Te mantendremos al tanto conforme nos acercamos al lanzamiento. Mientras tanto, cuéntaselo a un amigo.</p>
      <div class="divider"></div>
      <div class="signature">Hasta pronto,<br><strong>Jackson</strong><br>Fundador, Fintor</div>
    </div>
    <div class="footer"><p class="footer-text">Recibes esto porque te uniste al waitlist de Fintor en <a href="https://getfintor.com" class="footer-link">getfintor.com</a></p></div>` :
  `
    <div class="body">
      <p class="greeting">Hey!</p>
      <p class="body-text">You just secured your spot on the Fintor waitlist — and that means you'll be one of the first people to get access when we launch.</p>
      <p class="body-text">Fintor is your AI financial mentor. It learns about you, builds you a personalized financial plan, and coaches you every single day — in English or Spanish.</p>
      <div class="highlight">
        💡 <strong>Why Fintor?</strong> Most financial apps are built for people who already know what they're doing. Fintor is built for everyone — including the 42M+ Spanish speakers in the US who've been completely ignored by every other app.
      </div>
      <p class="body-text">We'll keep you posted as we get closer to launch. In the meantime, tell a friend — the more the merrier.</p>
      <div class="divider"></div>
      <div class="signature">Talk soon,<br><strong>Jackson</strong><br>Founder, Fintor</div>
    </div>
    <div class="footer"><p class="footer-text">You're receiving this because you joined the Fintor waitlist at <a href="https://getfintor.com" class="footer-link">getfintor.com</a></p></div>`;

  return emailShell(header + body, lang);
}

function drip1Html(lang) {
  const isEs = lang === 'es';
  const header = `
    <div class="header">
      <div class="logo-row">
        <div class="logo-icon">📈</div>
        <span class="logo-text">Fintor</span>
      </div>
      <div class="header-title">${isEs ? 'Lo que estamos construyendo para ti 👀' : "Here's what we're building for you 👀"}</div>
      <div class="header-sub">${isEs ? 'Un vistazo dentro de Fintor antes del lanzamiento.' : 'A sneak peek inside Fintor before launch.'}</div>
    </div>`;

  const body = isEs ? `
    <div class="body">
      <p class="greeting">¡Hola!</p>
      <p class="body-text">Llevas unos días en el waitlist, así que quería darte un vistazo real a lo que Fintor hace.</p>
      <div class="feature-item"><span class="feature-emoji">📊</span><div class="feature-text"><strong>Plan Financiero Personalizado</strong>Construido por IA según tus ingresos, metas y tolerancia al riesgo. No una plantilla genérica — tu plan real.</div></div>
      <div class="feature-item"><span class="feature-emoji">🔥</span><div class="feature-text"><strong>Sistema de Racha Diaria</strong>Inicia sesión cada día y construye tu racha. Los buenos hábitos financieros empiezan por aparecer — Fintor lo hace adictivo.</div></div>
      <div class="feature-item"><span class="feature-emoji">💬</span><div class="feature-text"><strong>Asesor IA, Cuando Quieras</strong>Pregunta cualquier cosa — "¿Debo pagar deudas o invertir?" Respuestas reales basadas en tu situación.</div></div>
      <div class="feature-item"><span class="feature-emoji">📈</span><div class="feature-text"><strong>Seguimiento de Portafolio</strong>Ve todas tus inversiones en un solo lugar con precios en tiempo real. Acciones, ETFs, cripto — todo.</div></div>
      <div class="feature-item"><span class="feature-emoji">🇪🇸</span><div class="feature-text"><strong>Soporte Completo en Español</strong>Cada función, cada pantalla — completamente en español. Construimos esto para todos.</div></div>
      <p class="body-text">Esto es solo el comienzo. Tenemos mucho más planeado y tú serás el primero en verlo.</p>
      <div class="divider"></div>
      <div class="signature">Hasta pronto,<br><strong>Jackson</strong><br>Fundador, Fintor</div>
    </div>
    <div class="footer"><p class="footer-text">Recibes esto porque te uniste al waitlist de Fintor en <a href="https://getfintor.com" class="footer-link">getfintor.com</a></p></div>` :
  `
    <div class="body">
      <p class="greeting">Hey!</p>
      <p class="body-text">You've been on the waitlist for a few days, so I wanted to give you a real look at what Fintor actually does.</p>
      <div class="feature-item"><span class="feature-emoji">📊</span><div class="feature-text"><strong>Personalized Financial Plan</strong>Built by AI based on your income, goals, and risk tolerance. Not a generic template — your actual plan.</div></div>
      <div class="feature-item"><span class="feature-emoji">🔥</span><div class="feature-text"><strong>Daily Streak System</strong>Log in every day and build your streak. Good financial habits start with showing up — Fintor makes that addictive.</div></div>
      <div class="feature-item"><span class="feature-emoji">💬</span><div class="feature-text"><strong>AI Advisor, Anytime</strong>Ask anything — "Should I pay off debt or invest?" "How much should I save?" Real answers based on your situation.</div></div>
      <div class="feature-item"><span class="feature-emoji">📈</span><div class="feature-text"><strong>Portfolio Tracking</strong>See all your investments in one place with real-time prices. Stocks, ETFs, crypto — all of it.</div></div>
      <div class="feature-item"><span class="feature-emoji">🇪🇸</span><div class="feature-text"><strong>Full Spanish Support</strong>Every feature, every screen — completely in Spanish. We built this for everyone.</div></div>
      <p class="body-text">This is just the beginning. We have a lot more planned and you'll be the first to see it.</p>
      <div class="divider"></div>
      <div class="signature">Talk soon,<br><strong>Jackson</strong><br>Founder, Fintor</div>
    </div>
    <div class="footer"><p class="footer-text">You're receiving this because you joined the Fintor waitlist at <a href="https://getfintor.com" class="footer-link">getfintor.com</a></p></div>`;

  return emailShell(header + body, lang);
}

function drip2Html(lang) {
  const isEs = lang === 'es';
  const header = `
    <div class="header">
      <div class="logo-row">
        <div class="logo-icon">📈</div>
        <span class="logo-text">Fintor</span>
      </div>
      <div class="header-title">${isEs ? 'Estamos en beta — y tú nos estás ayudando a mejorarlo 🛠️' : "We're in beta — and you're helping shape it 🛠️"}</div>
      <div class="header-sub">${isEs ? 'Una actualización honesta del equipo de Fintor.' : 'An honest update from the Fintor team.'}</div>
    </div>`;

  const body = isEs ? `
    <div class="body">
      <p class="greeting">¡Hola!</p>
      <p class="body-text">Quiero ser honesto contigo — Fintor todavía está en beta. Estamos probando, refinando y asegurándonos de que todo esté perfecto antes de abrir las puertas.</p>
      <p class="body-text">¿Y sabes qué? Eso es bueno para ti. Significa que cuando tengas acceso, recibirás algo construido con cuidado — no algo apresurado.</p>
      <div class="highlight">
        🛠️ <strong>¿Qué significa beta?</strong> Estamos haciendo pruebas finales, corrigiendo detalles y puliendo la experiencia. Como miembro del waitlist, obtendrás acceso anticipado antes del lanzamiento público — y tu retroalimentación moldeará directamente lo que Fintor se convierte.
      </div>
      <p class="body-text">Mientras tanto, si tienes preguntas, ideas, o solo quieres saludar — responde a este correo. Leo cada uno.</p>
      <div class="cta-block">
        <a href="https://getfintor.com" class="cta-btn">Visita getfintor.com →</a>
        <p class="cta-sub">Comparte con un amigo que necesite un mentor financiero</p>
      </div>
      <div class="divider"></div>
      <div class="signature">Hasta pronto,<br><strong>Jackson</strong><br>Fundador, Fintor</div>
    </div>
    <div class="footer"><p class="footer-text">Recibes esto porque te uniste al waitlist de Fintor en <a href="https://getfintor.com" class="footer-link">getfintor.com</a></p></div>` :
  `
    <div class="body">
      <p class="greeting">Hey!</p>
      <p class="body-text">I want to be real with you — Fintor is still in beta. We're testing, refining, and making sure everything is exactly right before we open the doors.</p>
      <p class="body-text">And honestly? That's a good thing for you. It means when you get access, you'll be getting something that's been built carefully — not rushed out the door.</p>
      <div class="highlight">
        🛠️ <strong>What beta means:</strong> We're working through final testing, fixing edge cases, and polishing the experience. As a waitlist member, you'll get early access before the public App Store launch — and your feedback will directly shape what Fintor becomes.
      </div>
      <p class="body-text">In the meantime, if you have questions, ideas, or just want to say hi — reply to this email. I read every single one.</p>
      <div class="cta-block">
        <a href="https://getfintor.com" class="cta-btn">Visit getfintor.com →</a>
        <p class="cta-sub">Share with a friend who needs a financial mentor</p>
      </div>
      <div class="divider"></div>
      <div class="signature">Talk soon,<br><strong>Jackson</strong><br>Founder, Fintor</div>
    </div>
    <div class="footer"><p class="footer-text">You're receiving this because you joined the Fintor waitlist at <a href="https://getfintor.com" class="footer-link">getfintor.com</a></p></div>`;

  return emailShell(header + body, lang);
}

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
        model: FINTOR_MODEL,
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

// ── SOCIAL POST GENERATOR ──
app.post('/social', async (req, res) => {
  const { lang = 'en', topic = 'mixed', mode = 'marketing' } = req.body;
  const isEs = lang === 'es';
  const handle = isEs ? '@fintor_es' : '@fintorapp';

  const STRATEGY_PROMPTS = {
    mixed: `Generate a balanced mix of all 7 post types: feature (spotlight a Fintor feature), cta (drive signups to getfintor.com), story (relatable user scenario), compare (subtle jab at Monarch Money $14.99/mo or Rocket Money), spanish (highlight Fintor's unique Spanish support), bts (behind-the-scenes builder content), tip (pure finance value). Use exactly this distribution: 1 feature, 1 cta, 1 story, 1 compare, 1 tip.`,
    feature: `Generate 5 posts spotlighting Fintor features. Features to highlight: AI Financial Advisor (personalized advice), AI-Built 7-section financial plan, Daily Streak system (builds financial habits like Duolingo), Money Score (financial health score out of 100), Live Portfolio Tracking with real-time prices, Full Spanish support (the ONLY finance app in Spanish). Each post should make the feature feel exciting and tangible.`,
    cta: `Generate 5 posts designed to drive signups to the Fintor waitlist at getfintor.com. Make them urgent but not pushy. Angles: early access exclusivity, free vs paid competitors, being first, Spanish speakers finally have an app, building wealth starts now. Every post must naturally include getfintor.com.`,
    compare: `Generate 5 posts that subtly position Fintor against competitors. Facts to use: Monarch Money costs $14.99/mo and has NO Spanish support. Rocket Money has no AI advisor. Origin costs $12.99/mo. No competitor has a daily streak system. No competitor has native Spanish. Fintor is FREE to start. Posts should be confident and factual, NOT mean-spirited. Let the facts do the talking.`,
    story: `Generate 5 posts that tell relatable user stories showing Fintor solving real problems. Stories: college student who didn't know their credit score, first-gen immigrant managing money in a new country, person who had no idea where their paycheck went, someone who finally started investing at 25 after using Fintor, a bilingual family finally finding a finance app in Spanish. Make them feel real and specific.`,
    bts: `Generate 5 behind-the-scenes builder posts from the perspective of Jackson, the 20-year-old founder building Fintor as a UT Austin student. Themes: shipping features late at night, getting first beta testers, why he built it (no finance apps in Spanish), the journey from idea to app, learning to code while in school. Honest, raw, and relatable — the kind of content that makes people root for an underdog.`,
    spanish: `Generate 5 posts highlighting that Fintor is the ONLY AI finance app built natively in both English and Spanish. Angle: 42M+ Spanish speakers in the US are ignored by every finance app. Fintor was built for them. Post in ${isEs ? 'Spanish' : 'English'} but reference the Spanish community directly. This is Fintor's biggest competitive advantage — lean into it hard.`,
  };

  const strategyGuide = STRATEGY_PROMPTS[topic] || STRATEGY_PROMPTS.mixed;

  const prompt = `You are the marketing brain behind Fintor — an AI-powered personal finance app built by a 20-year-old UT Austin student. You've studied how Monarch Money, Rocket Money, and Origin Financial market themselves on Twitter/X and you're writing posts that are MORE engaging, more personal, and more targeted.

Fintor's key facts:
- Free to start (competitors charge $8-15/mo)
- AI Financial Advisor that gives personalized advice
- AI-Built 7-section financial plan
- Daily streak system (like Duolingo but for money)
- Money Score out of 100
- Live portfolio tracking
- THE ONLY finance app built natively in English AND Spanish
- Built by a college student — relatable, scrappy, real
- Waitlist at getfintor.com

You are writing for ${handle} in ${isEs ? 'Spanish (natural, conversational — not formal or corporate)' : 'English'}.

Strategy: ${strategyGuide}

Rules:
- Each post MUST be under 280 characters (hard limit)
- Tone: confident, direct, like a smart friend — never corporate or salesy
- Max 1-2 emojis per post, used purposefully
- NO hashtags
- NO specific stock tickers
- Posts should make people want to follow, share, or click getfintor.com
- Be specific — vague posts get ignored

Return ONLY a JSON array, no markdown, no extra text:
[
  {"type": "feature|cta|story|compare|spanish|bts|tip", "text": "post text here"},
  {"type": "feature|cta|story|compare|spanish|bts|tip", "text": "post text here"},
  {"type": "feature|cta|story|compare|spanish|bts|tip", "text": "post text here"},
  {"type": "feature|cta|story|compare|spanish|bts|tip", "text": "post text here"},
  {"type": "feature|cta|story|compare|spanish|bts|tip", "text": "post text here"}
]`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: FINTOR_MODEL,
        max_tokens: 1200,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    const data = await response.json();
    const text = data.content?.[0]?.text || '[]';
    const clean = text.replace(/```json|```/g, '').trim();
    const posts = JSON.parse(clean);
    res.json({ posts });
  } catch (e) {
    console.log('Social error:', e.message);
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
    const { error: dbError } = await supabase
      .from('waitlist')
      .insert({ email, language });

    if (dbError) {
      if (dbError.code === '23505') {
        return res.status(409).json({ error: 'Already on the waitlist' });
      }
      throw dbError;
    }

    await resend.emails.send({
      from: 'Jackson at Fintor <hello@getfintor.com>',
      to: email,
      subject: language === 'es' ? '¡Bienvenido a Fintor! 🎉' : 'Welcome to Fintor! 🎉',
      html: welcomeEmailHtml(language),
    });

    console.log('Waitlist signup:', email);
    res.json({ success: true });

  } catch (e) {
    console.log('Waitlist error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── EMAIL DRIP AGENT ──
const DRIP_SUBJECTS = {
  en: [
    "Here's what we're building for you 👀",
    "We're in beta — and you're helping shape it 🛠️",
  ],
  es: [
    "Lo que estamos construyendo para ti 👀",
    "Estamos en beta — y tú nos estás ayudando a mejorarlo 🛠️",
  ],
};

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
      const subject = DRIP_SUBJECTS[lang][stepIndex];
      const html = stepIndex === 0 ? drip1Html(lang) : drip2Html(lang);
      if (!subject) continue;

      await resend.emails.send({
        from: 'Jackson at Fintor <hello@getfintor.com>',
        to: user.email,
        subject,
        html,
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
// ── SEND WELCOME (for missed signups) ──
app.post('/send-welcome', async (req, res) => {
  const { email, language = 'en' } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required' });

  try {
    const aiResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: FINTOR_MODEL,
        max_tokens: 500,
        messages: [{ role: 'user', content: `Write a short, warm, and exciting welcome email for someone who just joined the Fintor waitlist. Fintor is an AI-powered personal finance app that gives users a personalized financial plan, daily AI coaching, portfolio tracking, and a daily streak system. It works in both English and Spanish. The email should be casual, friendly, and make them feel excited about the launch. It should be from "Jackson at Fintor". Keep it under 150 words. Do not include a subject line. Language: ${language === 'es' ? 'Spanish' : 'English'}.` }]
      }),
    });
    const aiData = await aiResponse.json();
    const emailBody = aiData.content?.[0]?.text || 'Welcome to Fintor! We\'re excited to have you on the waitlist.\n\n— Jackson at Fintor';

    await resend.emails.send({
      from: 'Jackson at Fintor <hello@getfintor.com>',
      to: email,
      subject: language === 'es' ? '¡Bienvenido a Fintor! 🚀' : 'Welcome to Fintor! 🚀',
      text: emailBody,
    });

    console.log('Manual welcome sent to:', email);
    res.json({ success: true });
  } catch (e) {
    console.log('Send welcome error:', e.message);
    res.status(500).json({ error: e.message });
  }
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Fintor server running on port ${PORT}`);
});