"""OpenAI Responses API wrapper with graceful no-key behaviour."""
import logging

from config.settings import Config

log = logging.getLogger(__name__)

_client = None


def client():
    global _client
    if not Config.OPENAI_API_KEY:
        return None
    if _client is None:
        from openai import OpenAI

        _client = OpenAI(api_key=Config.OPENAI_API_KEY, timeout=45)
    return _client


def available():
    return client() is not None


def complete(prompt, instructions, max_tokens=700):
    """Return text or None when the model is unavailable/fails."""
    c = client()
    if c is None:
        return None
    try:
        response = c.responses.create(
            model=Config.OPENAI_MODEL,
            instructions=instructions,
            input=prompt,
            max_output_tokens=max_tokens,
        )
        return (response.output_text or "").strip() or None
    except Exception as exc:  # noqa: BLE001
        log.warning("LLM completion failed: %s", exc)
        return None


def stream(prompt, instructions, max_tokens=800):
    """Yield text deltas. Raises if the model is unavailable so callers can fall back."""
    c = client()
    if c is None:
        raise RuntimeError("LLM not configured")
    events = c.responses.create(
        model=Config.OPENAI_MODEL,
        instructions=instructions,
        input=prompt,
        max_output_tokens=max_tokens,
        stream=True,
    )
    for event in events:
        if getattr(event, "type", "") == "response.output_text.delta":
            yield event.delta
