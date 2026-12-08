
import sys
from pathlib import Path
import shutil
import tempfile

from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from src.models.predict import predict
from backend.chat import router as chat_router


app = FastAPI(
    title="ORTHOËPIA API",
    description="AI-powered pronunciation assessment",
    version="1.0.0"
)

# Allow frontend to communicate with backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Gemini chat router
app.include_router(chat_router)


@app.get("/")
def home():
    return {
        "message": "Welcome to ORTHOËPIA API",
        "status": "running"
    }


@app.post("/predict")
async def predict_pronunciation(
    audio: UploadFile = File(...),
    transcript: str = Form(...)
):
    if not audio.filename:
        raise HTTPException(
            status_code=400,
            detail="Audio file is required"
        )

    if not audio.filename.lower().endswith(
        (".wav", ".mp3", ".flac", ".ogg")
    ):
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format"
        )

    temp_path = None

    try:
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=Path(audio.filename).suffix
        ) as temp_file:
            shutil.copyfileobj(audio.file, temp_file)
            temp_path = temp_file.name

        scores = predict(temp_path, transcript)

        return {
            "project": "ORTHOËPIA",
            "transcript": transcript,
            "scores": scores
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )

    finally:
        if temp_path and Path(temp_path).exists():
            Path(temp_path).unlink()

        await audio.close()
