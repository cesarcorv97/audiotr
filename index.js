
import express from 'express';
import multer from 'multer';
import fetch from 'node-fetch';
import cors from 'cors';

const app = express();
const upload = multer();
const PORT = process.env.PORT || 3000;

const HF_API_KEY = process.env.HF_API_KEY || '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';

app.use(cors());
app.use(express.json());

// Servir frontend simple
app.get('/', (req, res) => {
  res.send(`
  <!DOCTYPE html>
  <html lang="es">
  <head><meta charset="UTF-8" /><title>Audio Transcriber AI</title></head>
  <body style="font-family:sans-serif; background:#222; color:#eee; display:flex; flex-direction:column; align-items:center; padding:2rem;">
    <h1>Audio Transcriber AI</h1>
    <input type="file" id="audioFile" accept="audio/*" />
    <button id="transcribeBtn">Transcribir</button>
    <pre id="transcript" style="background:#333; padding:1rem; width:80%; height:150px; overflow:auto;"></pre>
    <button id="summarizeBtn" disabled>Generar Resumen</button>
    <pre id="summary" style="background:#333; padding:1rem; width:80%; height:100px; overflow:auto;"></pre>

    <script>
      const audioFile = document.getElementById('audioFile');
      const transcribeBtn = document.getElementById('transcribeBtn');
      const transcript = document.getElementById('transcript');
      const summarizeBtn = document.getElementById('summarizeBtn');
      const summary = document.getElementById('summary');

      transcribeBtn.onclick = async () => {
        if (!audioFile.files.length) {
          alert('Subí un archivo de audio primero');
          return;
        }
        transcript.textContent = 'Transcribiendo...';
        summary.textContent = '';
        summarizeBtn.disabled = true;

        const file = audioFile.files[0];
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/transcribe', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();

        if (data.text) {
          transcript.textContent = data.text;
          summarizeBtn.disabled = false;
        } else {
          transcript.textContent = 'Error en transcripción';
        }
      };

      summarizeBtn.onclick = async () => {
        summary.textContent = 'Generando resumen...';
        const res = await fetch('/summarize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: transcript.textContent }),
        });
        const data = await res.json();
        if (data.summary_text) {
          summary.textContent = data.summary_text;
        } else {
          summary.textContent = 'Error al generar resumen';
        }
      };
    </script>
  </body>
  </html>
  `);
});

// Transcribir audio
app.post('/transcribe', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Archivo no enviado' });

  try {
    const response = await fetch('https://api-inference.huggingface.co/models/openai/whisper-base', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + HF_API_KEY,
        'Content-Type': 'application/octet-stream',
      },
      body: req.file.buffer,
    });

    const json = await response.json();
    if (json.error) return res.status(500).json({ error: json.error });

    res.json({ text: json.text || '' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Resumir texto
app.post('/summarize', async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'Texto no enviado' });

  try {
    const response = await fetch('https://api-inference.huggingface.co/models/facebook/bart-large-cnn', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + HF_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ inputs: text }),
    });

    const json = await response.json();
    if (json.error) return res.status(500).json({ error: json.error });

    res.json(json[0]);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
