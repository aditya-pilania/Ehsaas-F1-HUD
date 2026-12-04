"""
Ehsaas F1 Race Engineer Voice Module (Phase 1)
Uses Microsoft Edge Neural TTS for natural male/female race engineer voices.
"""

import asyncio
import io
import edge_tts
import pygame

VOICES = {
    "male": "en-GB-RyanNeural",
    "female": "en-US-AvaNeural",
}
DEFAULT_GENDER = "male"
RATE = "+0%"  # Natural pit-wall radio speed


async def _synthesize(text: str, voice: str) -> bytes:
    communicate = edge_tts.Communicate(text, voice, rate=RATE)
    audio_bytes = bytearray()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_bytes.extend(chunk["data"])
    return bytes(audio_bytes)


def speak(text: str, gender: str = DEFAULT_GENDER) -> None:
    """Synthesize and play race engineer audio synchronously."""
    voice = VOICES.get(gender, VOICES[DEFAULT_GENDER])
    audio_data = asyncio.run(_synthesize(text, voice))
    if not pygame.mixer.get_init():
        pygame.mixer.init()
    pygame.mixer.music.load(io.BytesIO(audio_data), "mp3")
    pygame.mixer.music.play()
    while pygame.mixer.music.get_busy():
        pygame.time.Clock().tick(20)


if __name__ == "__main__":
    speak("Copy that, box this lap. Front left is at 72 percent, fuel for 4 laps.", gender="male")
