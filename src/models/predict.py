
import json
import torch
import torch.nn as nn
import numpy as np
import soundfile as sf

from pathlib import Path
from math import gcd
from scipy.signal import resample_poly
from transformers import AutoModel, AutoFeatureExtractor


# Paths
ROOT = Path(__file__).resolve().parents[2]
CHECKPOINT = ROOT / "models/checkpoints/best_scorer.pt"

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")


# Model architecture
class OrthoepiaScorer(nn.Module):
    def __init__(self, audio_dim, vocab_size):
        super().__init__()

        self.audio_lstm = nn.LSTM(
            audio_dim, 128, batch_first=True, bidirectional=True
        )

        self.char_emb = nn.Embedding(
            vocab_size, 64, padding_idx=0
        )

        self.text_lstm = nn.LSTM(
            64, 64, batch_first=True, bidirectional=True
        )

        self.head = nn.Sequential(
            nn.Linear(384, 128),
            nn.ReLU(),
            nn.Dropout(0.25),
            nn.Linear(128, 2),
            nn.Sigmoid()
        )

    @staticmethod
    def pool(x, mask):
        m = mask.unsqueeze(-1).to(x.dtype)
        return (x * m).sum(1) / m.sum(1).clamp(min=1)

    def forward(self, a, amask, c, cmask):
        ax, _ = self.audio_lstm(a)
        cx, _ = self.text_lstm(self.char_emb(c))

        combined = torch.cat([
            self.pool(ax, amask),
            self.pool(cx, cmask)
        ], dim=-1)

        return self.head(combined) * 10


# Load trained model
checkpoint = torch.load(
    CHECKPOINT, map_location=DEVICE, weights_only=False
)

char_to_id = checkpoint["char_to_id"]
MODEL_NAME = checkpoint["model_name"]

feature_extractor = AutoFeatureExtractor.from_pretrained(MODEL_NAME)

hubert = AutoModel.from_pretrained(MODEL_NAME)
hubert.config.output_hidden_states = True
hubert.to(DEVICE).eval()

for param in hubert.parameters():
    param.requires_grad = False

model = OrthoepiaScorer(
    hubert.config.hidden_size,
    len(char_to_id)
).to(DEVICE)

model.load_state_dict(checkpoint["model"])
model.eval()


# Audio preprocessing
def load_audio(audio_path):
    audio, sr = sf.read(audio_path)

    if audio.ndim == 2:
        audio = audio.mean(axis=1)

    audio = audio.astype(np.float32)

    if sr != 16000:
        g = gcd(sr, 16000)
        audio = resample_poly(
            audio, 16000 // g, sr // g
        ).astype(np.float32)

    return audio


# Prediction
def predict(audio_path, transcript):

    audio = load_audio(audio_path)

    inputs = feature_extractor(
        audio,
        sampling_rate=16000,
        return_tensors="pt",
        return_attention_mask=True
    )

    input_values = inputs["input_values"].to(DEVICE)
    attention_mask = inputs["attention_mask"].to(DEVICE)

    text = transcript.lower()

    char_ids = [
        char_to_id.get(c, 1) for c in text
    ] or [1]

    chars = torch.tensor(
        [char_ids], dtype=torch.long, device=DEVICE
    )

    char_mask = torch.ones_like(chars, dtype=torch.bool)

    with torch.no_grad():

        outputs = hubert(
            input_values=input_values,
            attention_mask=attention_mask,
            output_hidden_states=True,
            return_dict=True
        )

        h = torch.stack(
            outputs.hidden_states[1:], dim=0
        ).mean(dim=0)

        hmask = hubert._get_feature_vector_attention_mask(
            h.shape[1], attention_mask
        )

        scores = model(
            h, hmask, chars, char_mask
        )

    return {
        "fluency": round(scores[0, 0].item(), 2),
        "prosodic": round(scores[0, 1].item(), 2)
    }


if __name__ == "__main__":

    result = predict(
        "sample.wav",
        "Hello, how are you today?"
    )

    print("ORTHOEPIA Prediction")
    print(result)
