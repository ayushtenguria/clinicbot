import logging
from google import genai
from google.genai import types
from app.config import settings

logger = logging.getLogger(__name__)

_client: genai.Client | None = None

def get_gemini_client() -> genai.Client:
    global _client
    if _client is None:
        _client = genai.Client(api_key=settings.GEMINI_API_KEY)
    return _client


def build_contents(messages: list[dict]) -> list[types.Content]:
    """Convert message dicts to Gemini Content objects."""
    contents = []
    for msg in messages:
        role = "user" if msg["role"] == "user" else "model"
        contents.append(types.Content(
            role=role,
            parts=[types.Part.from_text(text=msg["content"])],
        ))
    return contents


async def generate_response(
    messages: list[dict],
    system_prompt: str,
    tools: list[types.Tool] | None = None,
    model: str = "gemini-2.0-flash",
) -> types.GenerateContentResponse:
    """Generate a response from Gemini with optional function calling."""
    client = get_gemini_client()
    contents = build_contents(messages)

    config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        temperature=0.7,
        max_output_tokens=1024,
    )
    if tools:
        config.tools = tools

    response = await client.aio.models.generate_content(
        model=model,
        contents=contents,
        config=config,
    )
    return response


async def generate_with_function_result(
    messages: list[dict],
    function_call_part: types.Part,
    function_result: dict,
    system_prompt: str,
    tools: list[types.Tool] | None = None,
    model: str = "gemini-2.0-flash",
) -> types.GenerateContentResponse:
    """Send function result back to Gemini to get a natural language response."""
    client = get_gemini_client()
    contents = build_contents(messages)

    # Add the model's function call
    contents.append(types.Content(
        role="model",
        parts=[function_call_part],
    ))

    # Add the function response
    contents.append(types.Content(
        role="user",
        parts=[types.Part.from_function_response(
            name=function_call_part.function_call.name,
            response=function_result,
        )],
    ))

    config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        temperature=0.7,
        max_output_tokens=1024,
    )
    if tools:
        config.tools = tools

    response = await client.aio.models.generate_content(
        model=model,
        contents=contents,
        config=config,
    )
    return response
