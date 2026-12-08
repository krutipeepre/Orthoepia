
from pathlib import Path
import os

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from google import genai
from dotenv import load_dotenv


# Load environment variables from backend/.env
ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(ENV_PATH)

# Validate Gemini API key
API_KEY = os.getenv("GEMINI_API_KEY")

if not API_KEY:
    raise RuntimeError(
        "GEMINI_API_KEY not found. Check backend/.env"
    )

# Initialize Gemini client
client = genai.Client(api_key=API_KEY)

router = APIRouter()


class ChatRequest(BaseModel):
    message: str


@router.post("/chat")
async def chat(request: ChatRequest):

    if not request.message.strip():
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty"
        )

    try:
        response = client.models.generate_content(
            model="gemini-3.5-flash",
            contents=f"""
You are ORTHOËPIA, a friendly English communication companion.

Your personality:
- Warm, intelligent, friendly and conversational.
- Speak naturally, like a thoughtful human companion.
- Help users improve their spoken English without judgment.
- Gently correct grammar and vocabulary mistakes when useful.
- Explain corrections briefly and naturally.
- Encourage users to express themselves confidently.
- Avoid sounding robotic, overly formal or like a textbook.

User: {request.message}
"""
        )

        if not response.text:
            raise HTTPException(
                status_code=502,
                detail="Gemini returned an empty response"
            )

        return {"reply": response.text}

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Gemini API error: {str(e)}"
        )
