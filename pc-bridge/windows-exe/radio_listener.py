"""
Ehsaas F1 Race Engineer Voice Listener (Phase 2 - Accurate Whisper + VAD)
Uses faster-whisper (offline, tiny model) with energy VAD and an F1 prompt
so custom names like "Ehsaas" and commands like "box this lap" are recognized accurately.
Also mutes mic capture while Ehsaas is speaking to prevent self-echo.
"""

from difflib import SequenceMatcher
import queue
import re
import threading
import time
from typing import Callable, Optional
import numpy as np
import sounddevice as sd
from faster_whisper import WhisperModel

WAKE_WORD = "ehsaas"
WAKE_VARIANTS = {"ehsaas", "ehsas", "esas", "esau", "ehsaan", "asas", "isas"}
INITIAL_PROMPT = "Ehsaas, box this lap, open MFD, tyre wear, fuel status, race update, gap."

INTENT_KEYWORDS = {
    "box_this_lap": ["box this lap", "box", "pit this lap", "pit now"],
    "open_mfd": ["open mfd", "mfd", "show mfd"],
    "tyre_wear": ["tyre", "tire", "tyres", "tires", "wear"],
    "fuel_status": ["fuel", "petrol"],
    "race_update": ["race update", "update", "status", "gap"],
}

# Shared event to pause mic capture while TTS is playing (prevents self-echo)
_speaking_event = threading.Event()


def _is_wake_word(word: str) -> bool:
    if word in WAKE_VARIANTS:
        return True
    return SequenceMatcher(None, word, WAKE_WORD).ratio() >= 0.72


def extract_command(text: str) -> Optional[str]:
    """Return the command portion if the phrase begins with 'Ehsaas' (fuzzy)."""
    cleaned = re.sub(r"[^\w\s]", "", text.lower()).strip()
    if not cleaned:
        return None

    words = cleaned.split()
    if _is_wake_word(words[0]):
        return " ".join(words[1:]).strip()
    if len(words) >= 2 and _is_wake_word(words[0] + words[1]):
        return " ".join(words[2:]).strip()
    return None


def parse_intent(command_text: str) -> str:
    """Map a spoken command string to a known intent."""
    for intent, keywords in INTENT_KEYWORDS.items():
        if any(kw in command_text for kw in keywords):
            return intent
    return "unknown"


def listen_loop(
    on_command: Callable[[str, str], None],
    model_size: str = "tiny",
    sample_rate: int = 16000,
    silence_rms: float = 0.015,
    silence_seconds: float = 0.7,
) -> None:
    """Blocking loop that captures speech segments via VAD and transcribes with Whisper."""
    print(f"Loading Whisper '{model_size}' model (first run downloads ~75 MB)...")
    model = WhisperModel(model_size, device="cpu", compute_type="int8")

    block_duration = 0.1  # 100 ms chunks
    block_size = int(sample_rate * block_duration)
    silence_blocks_limit = int(silence_seconds / block_duration)
    audio_queue: queue.Queue[np.ndarray] = queue.Queue()

    def _audio_callback(indata, frames, time_info, status):
        if not _speaking_event.is_set():
            audio_queue.put(indata[:, 0].copy())

    with sd.InputStream(
        samplerate=sample_rate,
        blocksize=block_size,
        dtype="float32",
        channels=1,
        callback=_audio_callback,
    ):
        print("Listening for 'Ehsaas'...")
        speech_chunks: list[np.ndarray] = []
        silent_blocks = 0
        recording = False

        while True:
            chunk = audio_queue.get()
            rms = float(np.sqrt(np.mean(chunk ** 2)))

            if rms >= silence_rms:
                recording = True
                silent_blocks = 0
                speech_chunks.append(chunk)
            elif recording:
                speech_chunks.append(chunk)
                silent_blocks += 1
                if silent_blocks >= silence_blocks_limit:
                    audio = np.concatenate(speech_chunks)
                    speech_chunks.clear()
                    silent_blocks = 0
                    recording = False

                    # Ignore tiny accidental clicks (< 0.4s)
                    if len(audio) < int(sample_rate * 0.4):
                        continue

                    segments, _ = model.transcribe(
                        audio,
                        language="en",
                        initial_prompt=INITIAL_PROMPT,
                        beam_size=1,
                        vad_filter=True,
                    )
                    text = " ".join(seg.text for seg in segments).strip()
                    if not text:
                        continue

                    print(f"[Heard] {text}")
                    command = extract_command(text)
                    if command is not None:
                        intent = parse_intent(command)
                        _speaking_event.set()
                        try:
                            on_command(intent, command)
                        finally:
                            time.sleep(0.25)
                            while not audio_queue.empty():
                                audio_queue.get_nowait()
                            _speaking_event.clear()


if __name__ == "__main__":
    from radio_voice import speak

    def _test_handler(intent: str, raw: str) -> None:
        print(f"[Ehsaas] Intent={intent} | Raw='{raw}'")
        if intent == "box_this_lap":
            speak("Copy that, box this lap.")
        elif intent == "tyre_wear":
            speak("Front left is at 72 percent, front right 68 percent.")
        elif intent == "fuel_status":
            speak("Fuel looks good, plus 1.4 laps remaining.")
        elif intent == "race_update":
            speak("P4, gap ahead is 1.8 seconds.")
        elif intent == "open_mfd":
            speak("Opening MFD.")
        else:
            speak("Say again, didn't catch that.")

    listen_loop(_test_handler)
