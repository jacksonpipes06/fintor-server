const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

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
    console.log('Anthropic response status:', response.status);
    console.log('Reply preview:', JSON.stringify(data.content?.[0]?.text?.slice(0, 500)));
    if (data.error) {
      console.log('Anthropic error:', data.error);
    }
    res.json(data);
  } catch (e) {
    console.log('Server error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Fintor server running on port ${PORT}`);
});